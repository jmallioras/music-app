# Θεωρία: οδηγίες για κάθε session

- Πριν από οτιδήποτε άλλο, διάβασε το `HANDOFF.md`.
- Περιεχόμενο και UI στα ελληνικά. Οι απαντήσεις προς τον John σύντομες.
- Νέο μάθημα: `src/content/lessons/NN.md` με frontmatter (number, title, date). Δομή: περίληψη, θεωρία με ```staff, `### Tips`, `### Να εξασκήσω`. Διόρθωσε λάθη στις σημειώσεις. Ρώτα την ημερομηνία αν λείπει.
- Το πεντάγραμμο ζωγραφίζεται μόνο από το `src/lib/staff.ts`. Τα μουσικά δεδομένα έρχονται μόνο από το `src/lib/music.ts`. Μετά από αλλαγές σε αυτά, τρέξε `npm test`.
- Deploy: push στο `main` → Netlify. Μην κάνεις commit secrets. Το `APP_PASSPHRASE` ζει μόνο στο Netlify.
