# IEEE Two-Column LaTeX Compilation Guide

## Included Files
- `smart_health_triage_ieee.tex` — Complete official `IEEEtran` (`conference` class) LaTeX manuscript.
- `references.bib` — Complete verified BibTeX bibliography (15 verified entries).
- `figures/` — All 8 publication figures (`fig1_system_architecture.png` through `fig8_specialization_confusion_matrix.png`, plus vector `.pdf` versions of Figures 1–4).

## Before Compiling: Author Metadata Checklist
Open `smart_health_triage_ieee.tex` and replace the placeholder author block lines inside `\author{...}`:
- `[Student Author Name]`
- `[Faculty Supervisor Name]`
- `[Institution / University Name], [City, Country]`
- `[author.email@institution.edu]` and `[supervisor.email@institution.edu]`

## Option A: Overleaf (Recommended Zero-Install Build)
1. Zip the entire `docs/ieee_paper/` directory (or upload `smart_health_triage_ieee.tex`, `references.bib`, and the `figures/` folder to a new Overleaf project).
2. Set the compiler to `pdfLaTeX` (TeX Live 2023 or newer).
3. Click **Recompile**. Overleaf automatically runs `pdflatex` + `bibtex` and resolves all citations and figures.

## Option B: Local TeX Live / MiKTeX
Run inside `docs/ieee_paper/`:
```bash
pdflatex smart_health_triage_ieee.tex
bibtex smart_health_triage_ieee
pdflatex smart_health_triage_ieee.tex
pdflatex smart_health_triage_ieee.tex
```
*(Ensure standard packages `IEEEtran`, `cite`, `booktabs`, `amsmath`, `graphicx`, `hyperref`, and `microtype` are installed.)*
