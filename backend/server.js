const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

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
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'employee', 'user')),
    fullName TEXT NOT NULL,
    isActive INTEGER NOT NULL DEFAULT 1,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  );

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
    barcode TEXT UNIQUE,
    location TEXT,
    supplier TEXT,
    FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE CASCADE
  );

  CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    productId INTEGER NOT NULL,
    userId INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('in', 'out', 'transfer', 'adjustment')),
    quantity INTEGER NOT NULL,
    previousQuantity INTEGER NOT NULL,
    newQuantity INTEGER NOT NULL,
    reason TEXT,
    reference TEXT,
    notes TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact TEXT,
    email TEXT,
    phone TEXT,
    address TEXT,
    isActive INTEGER NOT NULL DEFAULT 1
  );
`);

// Seed initial data
function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(1) as c FROM users').get().c;
  if (userCount === 0) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    const insertUser = db.prepare(`
      INSERT INTO users (username, email, password, role, fullName) 
      VALUES (?, ?, ?, ?, ?)
    `);
    
    const tx = db.transaction(() => {
      insertUser.run('admin', 'admin@fortek.com', hashedPassword, 'admin', 'Administrateur Principal');
      insertUser.run('employee1', 'employee@fortek.com', bcrypt.hashSync('emp123', 10), 'employee', 'Employé Stock');
      insertUser.run('user1', 'user@fortek.com', bcrypt.hashSync('user123', 10), 'user', 'Utilisateur Standard');
    });
    tx();
  }

  const categoryCount = db.prepare('SELECT COUNT(1) as c FROM categories').get().c;
  if (categoryCount === 0) {
    const insertCategory = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
    const sampleCategories = [
      ['Électronique', 'Appareils électroniques et accessoires'],
      ['Vêtements', 'Vêtements et accessoires de mode'],
      ['Maison & Jardin', 'Articles pour la maison et le jardin'],
      ['Sports & Loisirs', 'Équipements sportifs et de loisirs'],
      ['Livres', 'Livres et publications'],
      ['Alimentation', 'Produits alimentaires et boissons'],
      ['Outillage', 'Outils et équipements professionnels']
    ];
    const tx = db.transaction(() => {
      for (const [name, description] of sampleCategories) {
        insertCategory.run(name, description);
      }
    });
    tx();
  }

  const supplierCount = db.prepare('SELECT COUNT(1) as c FROM suppliers').get().c;
  if (supplierCount === 0) {
    const insertSupplier = db.prepare(`
      INSERT INTO suppliers (name, contact, email, phone, address) 
      VALUES (?, ?, ?, ?, ?)
    `);
    
    const tx = db.transaction(() => {
      insertSupplier.run('Fournisseur Principal', 'Jean Dupont', 'contact@fournisseur.fr', '01 23 45 67 89', '123 Rue du Commerce, Paris');
      insertSupplier.run('Grossiste Électronique', 'Marie Martin', 'info@grossiste-elec.fr', '01 98 76 54 32', '456 Avenue de l\'Industrie, Lyon');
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
           p.barcode, p.location, p.supplier,
           c.name AS category
    FROM products p
    LEFT JOIN categories c ON c.id = p.categoryId
    WHERE p.id = ?
  `).get(id);
}

function getUserById(id) {
  return db.prepare('SELECT id, username, email, role, fullName, isActive FROM users WHERE id = ?').get(id);
}

function getUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ? AND isActive = 1').get(username);
}

// Middleware d'authentification
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token d\'accès requis' });
  }

  try {
    // Pour simplifier, on utilise le username comme token
    // En production, utilisez JWT
    const user = getUserByUsername(token);
    if (!user) {
      return res.status(403).json({ error: 'Token invalide' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Token invalide' });
  }
}

// Middleware de vérification des rôles
function requireRole(roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Permissions insuffisantes' });
    }
    
    next();
  };
}

// Routes
app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// Authentication
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Nom d\'utilisateur et mot de passe requis' });
  }

  try {
    const user = getUserByUsername(username);
    if (!user) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    // Retourner les informations utilisateur (sans le mot de passe)
    const { password: _, ...userInfo } = user;
    res.json({
      user: userInfo,
      token: username // En production, utilisez JWT
    });
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

// Users (Admin only)
app.get('/api/users', authenticateToken, requireRole(['admin']), (req, res) => {
  const rows = db.prepare('SELECT id, username, email, role, fullName, isActive, createdAt FROM users ORDER BY createdAt DESC').all();
  res.json(rows);
});

app.post('/api/users', authenticateToken, requireRole(['admin']), async (req, res) => {
  const { username, email, password, role, fullName } = req.body;
  
  if (!username || !email || !password || !role || !fullName) {
    return res.status(400).json({ error: 'Tous les champs sont requis' });
  }

  if (!['admin', 'employee', 'user'].includes(role)) {
    return res.status(400).json({ error: 'Rôle invalide' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const info = db.prepare(`
      INSERT INTO users (username, email, password, role, fullName) 
      VALUES (?, ?, ?, ?, ?)
    `).run(username, email, hashedPassword, role, fullName);
    
    const created = getUserById(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    if (String(err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Nom d\'utilisateur ou email déjà existant' });
    }
    res.status(500).json({ error: 'Échec de la création de l\'utilisateur' });
  }
});

// Categories
app.get('/api/categories', authenticateToken, (req, res) => {
  const rows = db.prepare('SELECT id, name, description FROM categories ORDER BY name ASC').all();
  res.json(rows);
});

app.post('/api/categories', authenticateToken, requireRole(['admin', 'employee']), (req, res) => {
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

app.put('/api/categories/:id', authenticateToken, requireRole(['admin', 'employee']), (req, res) => {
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

app.delete('/api/categories/:id', authenticateToken, requireRole(['admin']), (req, res) => {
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
app.get('/api/products', authenticateToken, (req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.name, p.categoryId, p.quantity, p.price, p.minStock, p.description,
           p.barcode, p.location, p.supplier,
           c.name AS category
    FROM products p
    LEFT JOIN categories c ON c.id = p.categoryId
    ORDER BY p.name ASC
  `).all();
  
  const normalized = rows.map(r => ({
    ...r,
    quantity: Number(r.quantity) || 0,
    price: Number(r.price) || 0,
    minStock: Number(r.minStock) || 0
  }));
  res.json(normalized);
});

app.post('/api/products', authenticateToken, requireRole(['admin', 'employee']), (req, res) => {
  const { name, categoryId, quantity, price, minStock, description, barcode, location, supplier } = req.body || {};
  if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name is required' });
  if (!Number.isInteger(categoryId)) return res.status(400).json({ error: 'categoryId must be an integer' });
  const qty = Number.isFinite(quantity) ? Math.max(0, Math.trunc(quantity)) : 0;
  const pr = Number.isFinite(price) ? Number(price) : 0;
  const min = Number.isFinite(minStock) ? Math.max(0, Math.trunc(minStock)) : 0;
  
  try {
    const info = db.prepare(`
      INSERT INTO products (name, categoryId, quantity, price, minStock, description, barcode, location, supplier) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name.trim(), categoryId, qty, pr, min, description || null, barcode || null, location || null, supplier || null);
    
    const created = getProductByIdWithCategory(info.lastInsertRowid);
    created.quantity = Number(created.quantity) || 0;
    created.price = Number(created.price) || 0;
    created.minStock = Number(created.minStock) || 0;
    res.status(201).json(created);
  } catch (err) {
    if (String(err).includes('FOREIGN KEY')) {
      return res.status(400).json({ error: 'Invalid categoryId' });
    }
    if (String(err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Barcode already exists' });
    }
    res.status(500).json({ error: 'Failed to create product' });
  }
});

app.put('/api/products/:id', authenticateToken, requireRole(['admin', 'employee']), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const { name, categoryId, quantity, price, minStock, description, barcode, location, supplier } = req.body || {};
  if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name is required' });
  if (!Number.isInteger(categoryId)) return res.status(400).json({ error: 'categoryId must be an integer' });
  const qty = Number.isFinite(quantity) ? Math.max(0, Math.trunc(quantity)) : 0;
  const pr = Number.isFinite(price) ? Number(price) : 0;
  const min = Number.isFinite(minStock) ? Math.max(0, Math.trunc(minStock)) : 0;
  
  try {
    const info = db.prepare(`
      UPDATE products 
      SET name = ?, categoryId = ?, quantity = ?, price = ?, minStock = ?, description = ?, 
          barcode = ?, location = ?, supplier = ? 
      WHERE id = ?
    `).run(name.trim(), categoryId, qty, pr, min, description || null, barcode || null, location || null, supplier || null, id);
    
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
    if (String(err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Barcode already exists' });
    }
    res.status(500).json({ error: 'Failed to update product' });
  }
});

app.delete('/api/products/:id', authenticateToken, requireRole(['admin']), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Product not found' });
  res.status(204).end();
});

// Stock Movements
app.post('/api/stock/move', authenticateToken, requireRole(['admin', 'employee']), (req, res) => {
  const { productId, type, quantity, reason, reference, notes } = req.body;
  const userId = req.user.id;
  
  if (!productId || !type || !quantity || !['in', 'out', 'transfer', 'adjustment'].includes(type)) {
    return res.status(400).json({ error: 'Paramètres invalides' });
  }
  
  try {
    const product = getProductByIdWithCategory(productId);
    if (!product) {
      return res.status(404).json({ error: 'Produit non trouvé' });
    }
    
    const previousQuantity = product.quantity;
    let newQuantity = previousQuantity;
    
    switch (type) {
      case 'in':
        newQuantity = previousQuantity + quantity;
        break;
      case 'out':
        if (previousQuantity < quantity) {
          return res.status(400).json({ error: 'Stock insuffisant' });
        }
        newQuantity = previousQuantity - quantity;
        break;
      case 'adjustment':
        newQuantity = quantity;
        break;
      case 'transfer':
        newQuantity = quantity;
        break;
    }
    
    // Mettre à jour le stock
    db.prepare('UPDATE products SET quantity = ? WHERE id = ?').run(newQuantity, productId);
    
    // Enregistrer le mouvement
    const info = db.prepare(`
      INSERT INTO stock_movements (productId, userId, type, quantity, previousQuantity, newQuantity, reason, reference, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(productId, userId, type, quantity, previousQuantity, newQuantity, reason || null, reference || null, notes || null);
    
    // Retourner le produit mis à jour
    const updatedProduct = getProductByIdWithCategory(productId);
    updatedProduct.quantity = Number(updatedProduct.quantity) || 0;
    updatedProduct.price = Number(updatedProduct.price) || 0;
    updatedProduct.minStock = Number(updatedProduct.minStock) || 0;
    
    res.status(201).json({
      product: updatedProduct,
      movement: {
        id: info.lastInsertRowid,
        type,
        quantity,
        previousQuantity,
        newQuantity,
        reason,
        reference,
        notes,
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Échec de l\'opération de stock' });
  }
});

app.get('/api/stock/movements', authenticateToken, (req, res) => {
  const { productId, type, limit = 100 } = req.query;
  
  let query = `
    SELECT sm.*, p.name as productName, u.fullName as userName
    FROM stock_movements sm
    LEFT JOIN products p ON p.id = sm.productId
    LEFT JOIN users u ON u.id = sm.userId
    WHERE 1=1
  `;
  
  const params = [];
  if (productId) {
    query += ' AND sm.productId = ?';
    params.push(productId);
  }
  if (type) {
    query += ' AND sm.type = ?';
    params.push(type);
  }
  
  query += ' ORDER BY sm.createdAt DESC LIMIT ?';
  params.push(limit);
  
  const rows = db.prepare(query).all(...params);
  res.json(rows);
});

// Dashboard statistics
app.get('/api/dashboard', authenticateToken, (req, res) => {
  try {
    const stats = {
      totalProducts: db.prepare('SELECT COUNT(*) as count FROM products').get().count,
      totalCategories: db.prepare('SELECT COUNT(*) as count FROM categories').get().count,
      totalUsers: db.prepare('SELECT COUNT(*) as count FROM users WHERE isActive = 1').get().count,
      lowStockProducts: db.prepare(`
        SELECT COUNT(*) as count FROM products 
        WHERE quantity <= minStock AND quantity > 0
      `).get().count,
      outOfStockProducts: db.prepare(`
        SELECT COUNT(*) as count FROM products 
        WHERE quantity = 0
      `).get().count,
      recentMovements: db.prepare(`
        SELECT sm.*, p.name as productName, u.fullName as userName
        FROM stock_movements sm
        LEFT JOIN products p ON p.id = sm.productId
        LEFT JOIN users u ON u.id = sm.userId
        ORDER BY sm.createdAt DESC
        LIMIT 10
      `).all()
    };
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors du chargement des statistiques' });
  }
});

// Suppliers
app.get('/api/suppliers', authenticateToken, (req, res) => {
  const rows = db.prepare('SELECT * FROM suppliers WHERE isActive = 1 ORDER BY name ASC').all();
  res.json(rows);
});

app.post('/api/suppliers', authenticateToken, requireRole(['admin', 'employee']), (req, res) => {
  const { name, contact, email, phone, address } = req.body;
  
  if (!name) {
    return res.status(400).json({ error: 'Nom du fournisseur requis' });
  }
  
  try {
    const info = db.prepare(`
      INSERT INTO suppliers (name, contact, email, phone, address) 
      VALUES (?, ?, ?, ?, ?)
    `).run(name.trim(), contact || null, email || null, phone || null, address || null);
    
    const created = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (error) {
    res.status(500).json({ error: 'Échec de la création du fournisseur' });
  }
});

app.listen(PORT, () => {
  console.log(`Inventory API running on http://localhost:${PORT}`);
});


