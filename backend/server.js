const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({ origin: '*'}));
app.use(express.json());

// Database setup
const db = new Database('inventory.db');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    categoryId INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    price REAL NOT NULL DEFAULT 0,
    minStock INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE CASCADE
  );
`);

function seedIfEmpty() {
  const categoryCount = db.prepare('SELECT COUNT(1) as c FROM categories').get().c;
  if (categoryCount === 0) {
    const insertCategory = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
    const sampleCategories = [
      ['Électronique', 'Appareils électroniques et accessoires'],
      ['Vêtements', 'Vêtements et accessoires de mode'],
      ['Maison & Jardin', 'Articles pour la maison et le jardin'],
      ['Sports & Loisirs', 'Équipements sportifs et de loisirs'],
      ['Livres', 'Livres et publications']
    ];
    const tx = db.transaction(() => {
      for (const [name, description] of sampleCategories) {
        insertCategory.run(name, description);
      }
    });
    tx();
  }
}

seedIfEmpty();

// Helpers
function getCategoryById(id) {
  return db.prepare('SELECT id, name, description FROM categories WHERE id = ?').get(id);
}

function getProductByIdWithCategory(id) {
  return db.prepare(`
    SELECT p.id, p.name, p.categoryId, p.quantity, p.price, p.minStock, p.description,
           c.name AS category
    FROM products p
    LEFT JOIN categories c ON c.id = p.categoryId
    WHERE p.id = ?
  `).get(id);
}

// Routes
app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// Categories
app.get('/api/categories', (req, res) => {
  const rows = db.prepare('SELECT id, name, description FROM categories ORDER BY name ASC').all();
  res.json(rows);
});

app.post('/api/categories', (req, res) => {
  const { name, description } = req.body || {};
  if (!name || typeof name !== 'string') {
    return res.status(400).json({ error: 'name is required' });
  }
  try {
    const info = db
      .prepare('INSERT INTO categories (name, description) VALUES (?, ?)')
      .run(name.trim(), description || null);
    const created = getCategoryById(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    if (String(err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Category name already exists' });
    }
    res.status(500).json({ error: 'Failed to create category' });
  }
});

app.put('/api/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const { name, description } = req.body || {};
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name is required' });
  try {
    const info = db
      .prepare('UPDATE categories SET name = ?, description = ? WHERE id = ?')
      .run(name.trim(), description || null, id);
    if (info.changes === 0) return res.status(404).json({ error: 'Category not found' });
    const updated = getCategoryById(id);
    res.json(updated);
  } catch (err) {
    if (String(err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Category name already exists' });
    }
    res.status(500).json({ error: 'Failed to update category' });
  }
});

app.delete('/api/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Category not found' });
    res.status(204).end();
  } catch (err) {
    if (String(err).includes('SQLITE_CONSTRAINT_FOREIGNKEY')) {
      return res.status(400).json({ error: 'Cannot delete category with products' });
    }
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// Products
app.get('/api/products', (req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.name, p.categoryId, p.quantity, p.price, p.minStock, p.description,
           c.name AS category
    FROM products p
    LEFT JOIN categories c ON c.id = p.categoryId
    ORDER BY p.name ASC
  `).all();
  // Ensure numeric types are correct
  const normalized = rows.map(r => ({
    ...r,
    quantity: Number(r.quantity) || 0,
    price: Number(r.price) || 0,
    minStock: Number(r.minStock) || 0
  }));
  res.json(normalized);
});

app.post('/api/products', (req, res) => {
  const { name, categoryId, quantity, price, minStock, description } = req.body || {};
  if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name is required' });
  if (!Number.isInteger(categoryId)) return res.status(400).json({ error: 'categoryId must be an integer' });
  const qty = Number.isFinite(quantity) ? Math.max(0, Math.trunc(quantity)) : 0;
  const pr = Number.isFinite(price) ? Number(price) : 0;
  const min = Number.isFinite(minStock) ? Math.max(0, Math.trunc(minStock)) : 0;
  try {
    const info = db.prepare(
      'INSERT INTO products (name, categoryId, quantity, price, minStock, description) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(name.trim(), categoryId, qty, pr, min, description || null);
    const created = getProductByIdWithCategory(info.lastInsertRowid);
    // Normalize numeric fields
    created.quantity = Number(created.quantity) || 0;
    created.price = Number(created.price) || 0;
    created.minStock = Number(created.minStock) || 0;
    res.status(201).json(created);
  } catch (err) {
    if (String(err).includes('FOREIGN KEY')) {
      return res.status(400).json({ error: 'Invalid categoryId' });
    }
    res.status(500).json({ error: 'Failed to create product' });
  }
});

app.put('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const { name, categoryId, quantity, price, minStock, description } = req.body || {};
  if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name is required' });
  if (!Number.isInteger(categoryId)) return res.status(400).json({ error: 'categoryId must be an integer' });
  const qty = Number.isFinite(quantity) ? Math.max(0, Math.trunc(quantity)) : 0;
  const pr = Number.isFinite(price) ? Number(price) : 0;
  const min = Number.isFinite(minStock) ? Math.max(0, Math.trunc(minStock)) : 0;
  try {
    const info = db.prepare(
      'UPDATE products SET name = ?, categoryId = ?, quantity = ?, price = ?, minStock = ?, description = ? WHERE id = ?'
    ).run(name.trim(), categoryId, qty, pr, min, description || null, id);
    if (info.changes === 0) return res.status(404).json({ error: 'Product not found' });
    const updated = getProductByIdWithCategory(id);
    updated.quantity = Number(updated.quantity) || 0;
    updated.price = Number(updated.price) || 0;
    updated.minStock = Number(updated.minStock) || 0;
    res.json(updated);
  } catch (err) {
    if (String(err).includes('FOREIGN KEY')) {
      return res.status(400).json({ error: 'Invalid categoryId' });
    }
    res.status(500).json({ error: 'Failed to update product' });
  }
});

app.delete('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Product not found' });
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`4Tek Inventory API running on http://localhost:${PORT}`);
});


