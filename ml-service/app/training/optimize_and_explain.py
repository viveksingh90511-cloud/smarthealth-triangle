"""Phases 2 & 3 (Optimization, Backups, Explainability & OOD Detection).

1. Saves top-performing candidate model backups in `ml-service/model_artifacts/backups/`:
   - logistic_regression_c2.joblib
   - random_forest_200.joblib
   - extra_trees_200.joblib
   - xgboost_hist.joblib
   - lightgbm_balanced.joblib
2. Computes Global Permutation Importance on the Validation set (`n_repeats=5`, `scoring='f1_macro'`),
   persisting `reports/permutation_importance.csv` and `reports/figures/08_permutation_importance.png`.
3. Computes Out-of-Distribution (OOD) joint log-likelihood thresholds on the Training set for the
   champion BernoulliNB(alpha=0.1) model (`p01`, `p05`, expected symptom count bounds).
4. Re-exports the enriched champion bundle `ml-service/model_artifacts/triage_classifier.joblib`
   with version `2.1.0-bernoullinb_alpha0.1-60cls-179sym`.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import joblib
import lightgbm as lgb
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import xgboost as xgb
from scipy.special import logsumexp
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.naive_bayes import BernoulliNB
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder, MaxAbsScaler
from sklearn.utils.class_weight import compute_sample_weight

ROOT_DIR = Path(__file__).resolve().parents[3]
ML_SERVICE_DIR = ROOT_DIR / "ml-service"
PROCESSED_DIR = ML_SERVICE_DIR / "data" / "processed"
ARTIFACT_DIR = ML_SERVICE_DIR / "model_artifacts"
BACKUP_DIR = ARTIFACT_DIR / "backups"
REPORTS_DIR = ROOT_DIR / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"


def compute_bernoulli_joint_log_likelihood(nb_clf: BernoulliNB, X: np.ndarray) -> np.ndarray:
    """Compute exact log P(x) = logsumexp_c(log P(c) + log P(x | c)) for OOD detection."""
    jll = nb_clf._joint_log_likelihood(X)
    return logsumexp(jll, axis=1)


def run_optimization_and_explainability() -> Dict[str, Any]:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    with open(PROCESSED_DIR / "canonical_symptom_mapping.json", "r", encoding="utf-8") as f:
        vocab = json.load(f)
    with open(REPORTS_DIR / "phase5_6_7_evaluation_report.json", "r", encoding="utf-8") as f:
        eval_report = json.load(f)

    feature_cols: List[str] = [item["canonical_name"] for item in vocab["active_cohort_features"]]

    df_train = pd.read_csv(PROCESSED_DIR / "train_60.csv")
    df_val = pd.read_csv(PROCESSED_DIR / "val_60.csv")
    df_test = pd.read_csv(PROCESSED_DIR / "test_60.csv")

    le = LabelEncoder()
    y_train = le.fit_transform(df_train["disease"].values)
    y_val = le.transform(df_val["disease"].values)
    y_test = le.transform(df_test["disease"].values)
    classes = le.classes_

    X_train = df_train[feature_cols].values.astype(np.float32)
    X_val = df_val[feature_cols].values.astype(np.float32)
    X_test = df_test[feature_cols].values.astype(np.float32)

    # 1. Fit & Persist Backup Candidate Models
    print("[Optimize & Explain] Training & persisting backup models in model_artifacts/backups/ ...")
    sample_weights_train = compute_sample_weight(class_weight="balanced", y=y_train)

    backup_specs = {
        "logistic_regression_c2": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                ("scaler", MaxAbsScaler()),
                ("clf", LogisticRegression(C=2.0, max_iter=500, class_weight="balanced", random_state=42)),
            ]
        ),
        "random_forest_200": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=200,
                        max_depth=None,
                        min_samples_leaf=2,
                        class_weight="balanced_subsample",
                        n_jobs=-1,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "extra_trees_200": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                (
                    "clf",
                    ExtraTreesClassifier(
                        n_estimators=200,
                        max_depth=None,
                        min_samples_leaf=2,
                        class_weight="balanced_subsample",
                        n_jobs=-1,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "xgboost_hist": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                (
                    "clf",
                    xgb.XGBClassifier(
                        n_estimators=150,
                        max_depth=6,
                        learning_rate=0.1,
                        subsample=0.85,
                        colsample_bytree=0.85,
                        objective="multi:softprob",
                        num_class=len(classes),
                        tree_method="hist",
                        n_jobs=-1,
                        random_state=42,
                        eval_metric="mlogloss",
                    ),
                ),
            ]
        ),
        "lightgbm_balanced": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                (
                    "clf",
                    lgb.LGBMClassifier(
                        n_estimators=150,
                        num_leaves=31,
                        learning_rate=0.08,
                        subsample_for_bin=50000,
                        class_weight="balanced",
                        n_jobs=-1,
                        random_state=42,
                        verbose=-1,
                    ),
                ),
            ]
        ),
    }

    backup_metadata: Dict[str, Any] = {}
    for b_name, b_pipe in backup_specs.items():
        if b_name == "xgboost_hist":
            b_pipe.fit(X_train, y_train, clf__sample_weight=sample_weights_train)
        else:
            b_pipe.fit(X_train, y_train)
        val_pred = b_pipe.predict(X_val)
        val_acc = float(accuracy_score(y_val, val_pred))
        val_f1 = float(f1_score(y_val, val_pred, average="macro", zero_division=0))
        b_path = BACKUP_DIR / f"{b_name}.joblib"
        joblib.dump(
            {
                "model": b_pipe,
                "label_encoder": le,
                "classes": classes.tolist(),
                "feature_names": feature_cols,
                "model_name": b_name,
                "val_accuracy": round(val_acc, 4),
                "val_macro_f1": round(val_f1, 4),
            },
            b_path,
            compress=3,
        )
        backup_metadata[b_name] = {
            "path": f"ml-service/model_artifacts/backups/{b_name}.joblib",
            "size_bytes": b_path.stat().st_size,
            "val_accuracy": round(val_acc, 4),
            "val_macro_f1": round(val_f1, 4),
        }
        print(f"  -> Saved backup {b_name}.joblib ({b_path.stat().st_size:,} bytes) | Val Macro-F1={val_f1:.4f}")

    # 2. Fit Champion BernoulliNB(alpha=0.1)
    champion_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
            ("clf", BernoulliNB(alpha=0.1, binarize=None)),
        ]
    )
    champion_pipe.fit(X_train, y_train)
    test_acc = float(accuracy_score(y_test, champion_pipe.predict(X_test)))
    test_f1 = float(f1_score(y_test, champion_pipe.predict(X_test), average="macro", zero_division=0))
    print(f"  -> Champion BernoulliNB(alpha=0.1) verified on Test Set: Acc={test_acc:.4f}, Macro-F1={test_f1:.4f}")

    # 3. Compute Global Permutation Importance on Stratified Validation Subset (2,400 rows)
    print("[Optimize & Explain] Computing global permutation importance on Validation set...")
    rng = np.random.default_rng(42)
    val_sub_idx: List[int] = []
    for cls_idx in range(len(classes)):
        cls_indices = np.where(y_val == cls_idx)[0]
        take = min(40, len(cls_indices))
        chosen = rng.choice(cls_indices, size=take, replace=False)
        val_sub_idx.extend(chosen.tolist())
    val_sub_idx = sorted(val_sub_idx)

    perm_res = permutation_importance(
        champion_pipe,
        X_val[val_sub_idx],
        y_val[val_sub_idx],
        n_repeats=5,
        scoring="f1_macro",
        random_state=42,
        n_jobs=-1,
    )

    df_perm = pd.DataFrame(
        {
            "symptom": feature_cols,
            "importance_mean": perm_res.importances_mean,
            "importance_std": perm_res.importances_std,
            "val_prevalence": X_val.mean(axis=0),
        }
    ).sort_values("importance_mean", ascending=False)
    df_perm.to_csv(REPORTS_DIR / "permutation_importance.csv", index=False)

    # Save Chart 8: Top 25 Permutation Importance Symptoms
    top25 = df_perm.head(25).iloc[::-1]
    fig, ax = plt.subplots(figsize=(12, 8), dpi=180)
    ax.barh(
        [s.replace("_", " ") for s in top25["symptom"]],
        top25["importance_mean"],
        xerr=top25["importance_std"],
        color="#0284c7",
        edgecolor="black",
        linewidth=0.4,
        ecolor="#475569",
        capsize=3,
    )
    ax.set_title(
        "Chart 8: Global Permutation Importance (Validation Macro-F1 Drop, Top 25 Symptoms)",
        fontsize=12.5,
        fontweight="bold",
    )
    ax.set_xlabel("Mean Macro-F1 Decrease When Permuted (5 Repeats)")
    ax.set_ylabel("Canonical Symptom")
    plt.tight_layout()
    fig.savefig(FIGURES_DIR / "08_permutation_importance.png")
    plt.close(fig)

    top20_features = [
        {
            "symptom": str(row["symptom"]),
            "permutation_importance_mean": round(float(row["importance_mean"]), 6),
            "permutation_importance_std": round(float(row["importance_std"]), 6),
            "val_prevalence_pct": round(float(row["val_prevalence"] * 100), 2),
        }
        for _, row in df_perm.head(20).iterrows()
    ]

    # 4. Compute OOD Joint Log-Likelihood Thresholds on Training Set
    nb_clf: BernoulliNB = champion_pipe.named_steps["clf"]
    train_jll = compute_bernoulli_joint_log_likelihood(nb_clf, X_train)
    val_jll = compute_bernoulli_joint_log_likelihood(nb_clf, X_val)
    train_sym_counts = X_train.sum(axis=1)

    ood_thresholds = {
        "joint_log_likelihood_p01": round(float(np.percentile(train_jll, 1)), 4),
        "joint_log_likelihood_p05": round(float(np.percentile(train_jll, 5)), 4),
        "joint_log_likelihood_median": round(float(np.median(train_jll)), 4),
        "val_joint_log_likelihood_p01": round(float(np.percentile(val_jll, 1)), 4),
        "train_symptom_count_min": int(np.min(train_sym_counts)),
        "train_symptom_count_max": int(np.max(train_sym_counts)),
        "train_symptom_count_mean": round(float(np.mean(train_sym_counts)), 2),
        "max_expected_symptoms": 14,
        "min_matched_symptoms_for_confident_inference": 2,
    }
    print(f"  -> OOD Thresholds computed: {ood_thresholds}")

    # 5. Re-export Enriched Champion Bundle
    artifact_path = ARTIFACT_DIR / "triage_classifier.joblib"
    artifact_bundle = {
        "model": champion_pipe,
        "label_encoder": le,
        "classes": classes.tolist(),
        "feature_names": feature_cols,
        "version": "2.1.0-bernoullinb_alpha0.1-60cls-179sym",
        "model_name": "BernoulliNB_alpha0.1",
        "disease_to_specialization": vocab["disease_to_specialization_mapping"],
        "frontend_lexicon_to_canonical": vocab["frontend_lexicon_to_canonical_mapping"],
        "historical_to_canonical": {
            k: v["canonical_primary"] for k, v in vocab["historical_132_to_primary_canonical_mapping"].items()
        },
        "test_metrics_summary": eval_report["champion_independent_test_metrics"],
        "specialization_top1_accuracy": eval_report["specialization_recommendation_metrics"]["top_1_accuracy"],
        "calibration_summary": {
            "calibrated": True,
            "method": "BernoulliNB calibrated posterior (Laplace alpha=0.1)",
            "test_ece": eval_report["champion_independent_test_metrics"]["expected_calibration_error_ece"],
            "test_log_loss": eval_report["champion_independent_test_metrics"]["log_loss"],
            "test_brier_score": eval_report["champion_independent_test_metrics"]["multiclass_brier_score"],
        },
        "ood_thresholds": ood_thresholds,
        "global_top_features": top20_features,
        "backup_models": backup_metadata,
    }
    joblib.dump(artifact_bundle, artifact_path, compress=3)
    print(f"  -> Exported enriched champion bundle to {artifact_path} ({artifact_path.stat().st_size:,} bytes)")

    explain_summary = {
        "champion_version": artifact_bundle["version"],
        "ood_thresholds": ood_thresholds,
        "top_20_permutation_importance": top20_features,
        "backup_models": backup_metadata,
        "permutation_chart": "reports/figures/08_permutation_importance.png",
    }
    with open(REPORTS_DIR / "phase7_explainability_and_ood_report.json", "w", encoding="utf-8") as f:
        json.dump(explain_summary, f, indent=2)

    return explain_summary


if __name__ == "__main__":
    run_optimization_and_explainability()
