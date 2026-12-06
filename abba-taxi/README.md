# אבא-טקסי

אפליקציית רשת (PWA) פרטית להסעות בין אבא לנעה.

- `public/`: האפליקציה (HTML/CSS/JS בלי שלב בנייה). Leaflet נמצא ב-`public/vendor`.
- `netlify/functions/api.mts`: שרת קטן ששומר מסמכים מוצפנים ב-Netlify Blobs ושולח התראות Web Push.

## הצפנה
הסוד המשפחתי נמצא רק בקישור (אחרי ה-`#`), ולכן הוא לא נשלח לשרת. מהסוד נגזרים מזהה חדר (גיבוב חד-כיווני) ומפתח AES-GCM.
כל מסמך וכל התראה מוצפנים בטלפון לפני השליחה, והשרת שומר רק מידע מוצפן.

## משתני סביבה ב-Netlify
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. יצירת מפתחות: `npx web-push generate-vapid-keys`.
