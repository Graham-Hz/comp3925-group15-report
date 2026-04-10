# COMP3925 Group 15 Data Story Website

## Project
**Title:** Women are more educated than ever - but are they equally paid?  
**Course:** COMP3925 Data Analysis Studio  
**Type:** Front-end storytelling website (static site + interactive charts)

## Files
- `index.html` - Main single-page website
- `styles.css` - Layout and visual design
- `script.js` - Navigation, CSV loading, and interactive charts
- `assets/` - Optional folder for any extra screenshots/images
- `data/PBI_csv/` - Power BI CSV exports used by charts

## Run Locally
Because the website reads CSV files with `fetch()`, **do not open with `file://` directly**.

Use one of these options:
1. VS Code Live Server (recommended)
2. Python simple server from project root:
   - `python -m http.server 8000`
   - Open `http://localhost:8000`

## Interactive Charts Using CSV
Current interactive visuals are powered by CSV files in `data/PBI_csv/`:
- `Total Graduates ... Sex.csv`
- `Median Income by Age Group and Sex.csv`
- `Pay Gap % 依據 Year 與 AgeGroup.csv`
- `Pay Gap % 依據 Year.csv`
- `Population (thousands) ... Age groups 與 Sex.csv`

If you update any CSV values, refresh the page to see updated charts.

## What You Can Customize
You may update these sections in `index.html` before submission:
- Hero summary text
- Data source links under **Data Sources**
- Insight text under each chart card
- Final deployment URL placeholder under **References / Credits**

## Deploy as a Static Site (Optional)
You can deploy this folder directly to:
- GitHub Pages
- Netlify
- Vercel (static mode)

After deployment, add the public website URL in the **References / Credits** section.

## Fast Submission URL (GitHub Pages)
If your instructor requires a public URL, this is the fastest stable method:

1. Create a new GitHub repository (for example: `comp3925-group15-data-story`).
2. Upload all project files in this folder to the repository root.
3. In GitHub, open **Settings > Pages**.
4. Under **Build and deployment**:
   - Source: `Deploy from a branch`
   - Branch: `main` and folder `/ (root)`
5. Save, then wait about 1-3 minutes.
6. Your URL will be:
   - `https://<your-github-username>.github.io/comp3925-group15-data-story/`

Before final submission, open the URL and confirm all charts load correctly.
