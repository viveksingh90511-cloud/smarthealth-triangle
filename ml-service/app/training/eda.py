"""Phase 4: Exploratory Data Analysis (EDA) & Statistical Visualizations.

Generates publication-grade charts and a structured EDA report in reports/
covering dataset dimensions, disease distribution, top 20 symptoms, missing-value
and duplicate analysis across source datasets, symptom count distribution,
feature correlation heatmap, and specialization balance.
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

ROOT_DIR = Path(__file__).resolve().parents[3]
ML_SERVICE_DIR = ROOT_DIR / "ml-service"
PROCESSED_DIR = ML_SERVICE_DIR / "data" / "processed"
REPORTS_DIR = ROOT_DIR / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"


def generate_eda_visualizations() -> dict:
    """Run statistical EDA on processed datasets and save visualizations to reports/figures/."""
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid", palette="deep")

    with open(REPORTS_DIR / "phase3_preprocessing_report.json", "r", encoding="utf-8") as f:
        prep_report = json.load(f)

    with open(PROCESSED_DIR / "canonical_symptom_mapping.json", "r", encoding="utf-8") as f:
        vocab = json.load(f)

    df_train = pd.read_csv(PROCESSED_DIR / "train_60.csv")
    df_val = pd.read_csv(PROCESSED_DIR / "val_60.csv")
    df_test = pd.read_csv(PROCESSED_DIR / "test_60.csv")
    df_cohort = pd.concat([df_train, df_val, df_test], ignore_index=True)
    df_hist = pd.read_csv(PROCESSED_DIR / "historical_deduplicated_304.csv")

    feature_cols = [item["canonical_name"] for item in vocab["active_cohort_features"]]

    # -----------------------------------------------------------------------
    # Chart 1: Disease Class Distribution (60 Curated Diseases colored by Specialization)
    # -----------------------------------------------------------------------
    fig, ax = plt.subplots(figsize=(14, 14), dpi=180)
    class_counts = (
        df_cohort.groupby(["disease", "specialization"])
        .size()
        .reset_index(name="records")
        .sort_values("records", ascending=True)
    )
    specs = sorted(class_counts["specialization"].unique())
    palette = sns.color_palette("tab20", n_colors=len(specs))
    spec_color = dict(zip(specs, palette))
    colors = [spec_color[s] for s in class_counts["specialization"]]

    ax.barh(class_counts["disease"], class_counts["records"], color=colors, edgecolor="black", linewidth=0.4)
    ax.set_title("Chart 1: Curated 60-Disease Triage Cohort Distribution (Deduplicated Unique Records)", fontsize=14, fontweight="bold")
    ax.set_xlabel("Unique Patient Symptom Profiles", fontsize=12)
    ax.set_ylabel("Disease Class", fontsize=12)
    ax.tick_params(axis="y", labelsize=8.5)

    handles = [plt.Rectangle((0, 0), 1, 1, color=spec_color[s]) for s in specs]
    ax.legend(handles, specs, title="Medical Specialization (12)", loc="lower right", fontsize=8.5, title_fontsize=9.5)
    plt.tight_layout()
    chart1_path = FIGURES_DIR / "01_disease_class_distribution.png"
    fig.savefig(chart1_path)
    plt.close(fig)

    # -----------------------------------------------------------------------
    # Chart 2: Top 20 Most Common Symptoms (Primary Cohort vs Historical Benchmark)
    # -----------------------------------------------------------------------
    fig, axes = plt.subplots(1, 2, figsize=(16, 7), dpi=180)

    sym_sums_primary = df_cohort[feature_cols].sum().sort_values(ascending=False).head(20)
    sns.barplot(
        x=sym_sums_primary.values,
        y=[s.replace("_", " ") for s in sym_sums_primary.index],
        ax=axes[0],
        color="#2563eb",
    )
    axes[0].set_title("Top 20 Symptoms — Primary 60-Class Cohort (56,762 Unique Rows)", fontsize=12, fontweight="bold")
    axes[0].set_xlabel("Active Record Count")
    axes[0].set_ylabel("Canonical Symptom")

    hist_feat_cols = [c for c in df_hist.columns if c not in ("disease", "source_dataset")]
    sym_sums_hist = df_hist[hist_feat_cols].sum().sort_values(ascending=False).head(20)
    sns.barplot(
        x=sym_sums_hist.values,
        y=[s.replace("_", " ") for s in sym_sums_hist.index],
        ax=axes[1],
        color="#0d9488",
    )
    axes[1].set_title("Top 20 Symptoms — Deduplicated Historical Dataset (304 Unique Rows)", fontsize=12, fontweight="bold")
    axes[1].set_xlabel("Active Record Count")
    axes[1].set_ylabel("Canonical Symptom")

    plt.tight_layout()
    chart2_path = FIGURES_DIR / "02_top_20_most_common_symptoms.png"
    fig.savefig(chart2_path)
    plt.close(fig)

    # -----------------------------------------------------------------------
    # Chart 3: Missing Values, Dead Features & Duplicate Audit Across Source Datasets
    # -----------------------------------------------------------------------
    fig, axes = plt.subplots(1, 2, figsize=(15, 6), dpi=180)

    datasets_labels = [
        "Historical Raw\n(4,920 rows)",
        "Primary 246K Raw\n(246,945 rows)",
        "Curated 60-Class\nRaw (69,565 rows)",
    ]
    unique_counts = [
        prep_report["historical_dataset_report"]["deduplicated_unique_rows"],
        prep_report["primary_dataset_report"]["full_dataset_deduplicated_rows"],
        prep_report["primary_dataset_report"]["curated_cohort_deduplicated_rows"],
    ]
    dup_counts = [
        prep_report["historical_dataset_report"]["exact_duplicate_train_rows"],
        prep_report["primary_dataset_report"]["full_dataset_exact_duplicates_removed"],
        prep_report["primary_dataset_report"]["curated_cohort_raw_rows"]
        - prep_report["primary_dataset_report"]["curated_cohort_deduplicated_rows"],
    ]

    x = np.arange(len(datasets_labels))
    axes[0].bar(x, unique_counts, label="Unique Records Retained", color="#16a34a")
    axes[0].bar(x, dup_counts, bottom=unique_counts, label="Exact Duplicates Removed", color="#dc2626")
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(datasets_labels)
    axes[0].set_ylabel("Number of Records")
    axes[0].set_title("Duplicate Record Audit Across Source Datasets", fontsize=12, fontweight="bold")
    axes[0].legend()

    for idx, (u, d) in enumerate(zip(unique_counts, dup_counts)):
        total = u + d
        pct_dup = d / total * 100
        axes[0].text(idx, total + 3000, f"{pct_dup:.1f}% Dup", ha="center", fontweight="bold", fontsize=9.5)

    audit_categories = [
        "Historical:\nEmpty Unnamed:133\nCells (NaN)",
        "Historical:\nAll-Zero Dead\nColumns",
        "Primary 246K:\nMissing Cells\n(NaN)",
        "Primary 246K:\nAll-Zero Dead\nColumns",
        "60-Class Cohort:\nInactive Columns\nPruned",
    ]
    audit_values = [
        4920,
        1,
        0,
        prep_report["primary_dataset_report"]["full_dataset_all_zero_columns_count"],
        prep_report["primary_dataset_report"]["curated_cohort_inactive_zero_symptoms_dropped"],
    ]
    bars = axes[1].bar(audit_categories, audit_values, color=["#f59e0b", "#ef4444", "#10b981", "#6366f1", "#8b5cf6"])
    axes[1].set_title("Missing Values & Dead/Inactive Feature Audit", fontsize=12, fontweight="bold")
    axes[1].set_ylabel("Count (Cells or Columns)")
    axes[1].tick_params(axis="x", labelsize=8.5)
    for bar, val in zip(bars, audit_values):
        axes[1].text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 80, str(val), ha="center", fontweight="bold")

    plt.tight_layout()
    chart3_path = FIGURES_DIR / "03_missing_values_and_duplicates_audit.png"
    fig.savefig(chart3_path)
    plt.close(fig)

    # -----------------------------------------------------------------------
    # Chart 4: Feature Correlation Heatmap (Top 25 Most Frequent Symptoms)
    # -----------------------------------------------------------------------
    top25_cols = df_cohort[feature_cols].sum().sort_values(ascending=False).head(25).index.tolist()
    corr_matrix = df_cohort[top25_cols].corr()

    fig, ax = plt.subplots(figsize=(14, 12), dpi=180)
    clean_labels = [c.replace("_", " ") for c in top25_cols]
    sns.heatmap(
        corr_matrix,
        xticklabels=clean_labels,
        yticklabels=clean_labels,
        cmap="coolwarm",
        center=0.0,
        annot=True,
        fmt=".2f",
        annot_kws={"size": 7},
        linewidths=0.3,
        ax=ax,
    )
    ax.set_title("Chart 4: Symptom Co-Occurrence Phi Correlation Heatmap (Top 25 Symptoms)", fontsize=13, fontweight="bold")
    plt.xticks(rotation=45, ha="right", fontsize=8.5)
    plt.yticks(fontsize=8.5)
    plt.tight_layout()
    chart4_path = FIGURES_DIR / "04_feature_correlation_heatmap.png"
    fig.savefig(chart4_path)
    plt.close(fig)

    # -----------------------------------------------------------------------
    # Chart 4B: Active Symptoms per Patient Distribution & Specialization Balance
    # -----------------------------------------------------------------------
    fig, axes = plt.subplots(1, 2, figsize=(15, 6), dpi=180)
    sym_per_row = df_cohort[feature_cols].sum(axis=1)
    bins = np.arange(sym_per_row.min() - 0.5, sym_per_row.max() + 1.5, 1)
    axes[0].hist(sym_per_row, bins=bins, color="#3b82f6", edgecolor="black", alpha=0.85)
    axes[0].set_title("Active Symptoms per Patient Profile Distribution", fontsize=12, fontweight="bold")
    axes[0].set_xlabel("Number of Active Symptoms")
    axes[0].set_ylabel("Number of Unique Records")

    spec_counts = df_cohort["specialization"].value_counts().sort_values(ascending=True)
    axes[1].barh(spec_counts.index, spec_counts.values, color="#0ea5e9", edgecolor="black")
    axes[1].set_title("Records Distribution Across 12 Medical Specializations", fontsize=12, fontweight="bold")
    axes[1].set_xlabel("Unique Records")

    plt.tight_layout()
    chart4b_path = FIGURES_DIR / "04b_symptom_combinations_and_specializations.png"
    fig.savefig(chart4b_path)
    plt.close(fig)

    # Compute top co-occurring symptom pairs
    corr_unstacked = corr_matrix.where(np.triu(np.ones(corr_matrix.shape), k=1).astype(bool)).stack().sort_values(ascending=False)
    top_pairs = [
        {"symptom_a": a, "symptom_b": b, "phi_correlation": round(float(val), 4)}
        for (a, b), val in corr_unstacked.head(15).items()
    ]

    eda_summary = {
        "total_cohort_unique_records": int(len(df_cohort)),
        "total_active_features": len(feature_cols),
        "total_diseases": int(df_cohort["disease"].nunique()),
        "total_specializations": int(df_cohort["specialization"].nunique()),
        "top_20_symptoms": {k: int(v) for k, v in sym_sums_primary.items()},
        "top_15_correlated_symptom_pairs": top_pairs,
        "specialization_distribution": {k: int(v) for k, v in spec_counts.items()},
        "charts_saved": [
            str(chart1_path.relative_to(ROOT_DIR)),
            str(chart2_path.relative_to(ROOT_DIR)),
            str(chart3_path.relative_to(ROOT_DIR)),
            str(chart4_path.relative_to(ROOT_DIR)),
            str(chart4b_path.relative_to(ROOT_DIR)),
        ],
    }

    with open(REPORTS_DIR / "phase4_eda_summary.json", "w", encoding="utf-8") as f:
        json.dump(eda_summary, f, indent=2)

    print("[Phase 4] Complete. Generated EDA visualizations in reports/figures/")
    return eda_summary


if __name__ == "__main__":
    generate_eda_visualizations()
