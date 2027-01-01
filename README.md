# किराना वेबसाइट

किराना की ऑनलाइन दुकान: सामान, झोला, ऑर्डर, UPI, डिलीवरी, और मालिक के लिए ऑर्डर, स्टॉक, खरीद और उधार खाता।

**पूरी हिंदी गाइड:** `START-HERE.html`

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/sarabjeetsingh3842-oss/kirana-store-website)

## चलाना

    npm ci
    npm start        # http://localhost:3000, मालिक का पेज /admin
    npm test

| नाम | काम |
| --- | --- |
| `ADMIN_PASSWORD` | मालिक का पहला पासवर्ड, कम से कम 8 अक्षर। एडमिन में अपना पासवर्ड बनाने पर यह बंद हो जाता है। भूल जाएँ तो इसे बदल दें। |
| `DATABASE_URL` | Postgres का लिंक। खाली हो तो कंप्यूटर पर `data/local` में हिसाब रहता है। |
| `SITE_URL` | अपना डोमेन, जैसे `https://example.in` (ज़रूरी नहीं) |

- `server/` Node और Express, `public/` पेज, `data/` शुरू का सामान और दुकान की सेटिंग।
- `npm run static` से `dist/` में बिना सर्वर वाली दुकान बनती है, जिसका ऑर्डर WhatsApp पर जाता है। GitHub Pages के लिए Actions में `github-pages` चलाएँ।
- `kirana-app/` फ़ोल्डर, अगर हो, तो दुकानदारों का अलग बिलिंग ऐप है।
- होम पेज की 3D दुकान `public/film/` के फ़्रेम से चलती है (`d` लैपटॉप, `p` मोबाइल), और सामान की 3D फ़ोटो `public/shots/` में हैं। एडमिन से चढ़ाई फ़ोटो इनकी जगह दिखती है।

फ़ॉन्ट: Khand और Mukta (SIL Open Font License)।
