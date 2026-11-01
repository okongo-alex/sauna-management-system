const express = require('express');
const router = express.Router();
const { getDb } = require('../database');

router.get('/', (_req, res) => {
  const profile = getDb().prepare(`SELECT * FROM company_profile WHERE id = 1`).get();
  res.json(profile);
});

router.put('/', (req, res) => {
  const { name, tagline, email, phone, address, logo_data_url } = req.body;
  const cleanName = typeof name === 'string' ? name.trim() : '';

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

  getDb().prepare(`
    INSERT INTO company_profile (id, name, tagline, email, phone, address, logo_data_url, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      tagline = excluded.tagline,
      email = excluded.email,
      phone = excluded.phone,
      address = excluded.address,
      logo_data_url = excluded.logo_data_url,
      updated_at = datetime('now')
  `).run(
    cleanName,
    typeof tagline === 'string' ? tagline.trim() : null,
    typeof email === 'string' ? email.trim() : null,
    typeof phone === 'string' ? phone.trim() : null,
    typeof address === 'string' ? address.trim() : null,
    typeof logo_data_url === 'string' && logo_data_url ? logo_data_url : null,
  );

  res.json(getDb().prepare(`SELECT * FROM company_profile WHERE id = 1`).get());
});

module.exports = router;