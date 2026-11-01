const express = require('express');
const router = express.Router();
const { getDb } = require('../database');

router.get('/', (_req, res) => {
  const profile = getDb().prepare(`SELECT * FROM company_profile WHERE id = 1`).get();
  res.json(profile);
});

router.put('/', (req, res) => {
  const {
    name,
    tagline,
    email,
    phone,
    address,
    logo_data_url,
    sauna_session_price_ksh,
    massage_session_price_ksh,
    full_package_price_ksh,
  } = req.body;
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const parsePrice = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? Math.round(number) : null;
  };

  if (!cleanName) {
    return res.status(400).json({ error: 'Company name is required' });
  }

  if (cleanName.length > 100) {
    return res.status(400).json({ error: 'Company name must be 100 characters or fewer' });
  }

  if (logo_data_url && (
    typeof logo_data_url !== 'string'
    || logo_data_url.length > 700_000
    || !/^data:image\/(png|jpeg|webp);base64,/.test(logo_data_url)
  )) {
    return res.status(400).json({ error: 'Logo must be a PNG, JPEG, or WebP image under 500 KB' });
  }

  const db = getDb();
  const saunaPrice = parsePrice(sauna_session_price_ksh);
  const massagePrice = parsePrice(massage_session_price_ksh);
  const fullPackagePrice = parsePrice(full_package_price_ksh);

  db.prepare(`
    INSERT INTO company_profile (
      id, name, tagline, email, phone, address, logo_data_url,
      sauna_session_price_ksh, massage_session_price_ksh, full_package_price_ksh, updated_at
    )
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      tagline = excluded.tagline,
      email = excluded.email,
      phone = excluded.phone,
      address = excluded.address,
      logo_data_url = excluded.logo_data_url,
      sauna_session_price_ksh = excluded.sauna_session_price_ksh,
      massage_session_price_ksh = excluded.massage_session_price_ksh,
      full_package_price_ksh = excluded.full_package_price_ksh,
      updated_at = datetime('now')
  `).run(
    cleanName,
    typeof tagline === 'string' ? tagline.trim() : null,
    typeof email === 'string' ? email.trim() : null,
    typeof phone === 'string' ? phone.trim() : null,
    typeof address === 'string' ? address.trim() : null,
    typeof logo_data_url === 'string' && logo_data_url ? logo_data_url : null,
    saunaPrice,
    massagePrice,
    fullPackagePrice,
  );

  const packageMap = {
    'Sauna session': saunaPrice,
    'Massage session': massagePrice,
    'Full package': fullPackagePrice,
  };

  Object.entries(packageMap).forEach(([name, price]) => {
    if (price !== null) {
      db.prepare(`UPDATE membership_plans SET price = ? WHERE name = ?`).run(price, name);
    }
  });

  res.json(db.prepare(`SELECT * FROM company_profile WHERE id = 1`).get());
});

module.exports = router;