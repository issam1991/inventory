# Inventory Management System

A comprehensive, user-friendly inventory management solution designed for warehouses and stores, featuring role-based access control, responsive design, and persistent user sessions.

## 🚀 Features

### Core Functionality
- **Role-Based Access Control**: Admin, Employee, and User roles with different permissions
- **Stock Management**: Real-time inventory tracking with entry/exit operations
- **Product Management**: Complete CRUD operations for products and categories
- **Stock Movement Tracking**: Detailed history of all inventory movements
- **Dashboard Analytics**: Real-time statistics and alerts
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **Persistent Login**: Users stay logged in across browser sessions

### User Experience
- **Simplified Interface**: Designed for non-technical users
- **Quick Operations**: Streamlined entry/exit processes for employees
- **Visual Alerts**: Color-coded stock status indicators
- **Autocomplete Search**: Fast product lookup with smart suggestions
- **Mobile-First Design**: Touch-friendly interface for tablets and phones

## 🏗️ Architecture

### Backend (Node.js + Express)
- **Database**: SQLite with better-sqlite3 for reliability
- **Authentication**: Token-based authentication with bcrypt password hashing
- **API**: RESTful endpoints with proper error handling
- **Security**: CORS enabled, input validation, and SQL injection protection

### Frontend (Vanilla JavaScript + Tailwind CSS)
- **Framework**: Pure HTML/CSS/JavaScript for maximum compatibility
- **Styling**: Tailwind CSS with custom responsive breakpoints
- **State Management**: Client-side state with localStorage persistence
- **UI Components**: Custom modals, notifications, and interactive elements

## 📊 Database Schema

### Tables
- **users**: User accounts with roles and authentication
- **categories**: Product categorization system
- **products**: Inventory items with stock levels and metadata
- **stock_movements**: Complete audit trail of all inventory changes
- **suppliers**: Vendor management system

### Key Features
- Foreign key constraints for data integrity
- Automatic timestamps for audit trails
- Unique constraints on critical fields
- Soft delete support for suppliers

## 🔐 User Roles & Permissions

### Admin
- Full system access
- User management
- Product/category CRUD operations
- Advanced reporting and analytics
- Dashboard overview

### Employee
- Quick stock entry/exit operations
- Product search and selection
- Basic inventory viewing
- Movement history access

### User
- Read-only access to inventory
- Basic product information viewing

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/4tek-inventory.git
   cd 4tek-inventory
   ```

2. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Start the backend server**
   ```bash
   npm start
   ```
   The API will be available at `http://localhost:3000`

4. **Open the frontend**
   - Open `repo_inventory.html` in your web browser
   - Or serve it using a local web server for better performance

### Default Login Credentials

| Role     | Username   | Email                  | Password  | Access Level         |
|----------|------------|------------------------|-----------|----------------------|
| Admin    | admin      | admin@fortek.com       | admin123  | Full system access   |
| Employee | employee1  | employee@fortek.com    | emp123    | Stock operations     |
| User     | user1      | user@fortek.com        | user123   | Read-only access     |

## 📱 Responsive Design

The application is fully responsive and optimized for:

- **Desktop**: Full-featured interface with all controls visible
- **Tablet**: Touch-optimized buttons and simplified navigation
- **Mobile**: Streamlined interface with essential functions only

### Mobile Features
- Touch-friendly buttons and inputs
- Swipe gestures for navigation
- Optimized font sizes and spacing
- Collapsible navigation menus

## 🔧 Development History

This project evolved through several key phases:

### Phase 1: Basic Inventory System
- Started with a simple HTML/CSS/JavaScript inventory tracker
- Basic product management with local storage
- Simple add/edit/delete functionality

### Phase 2: Backend Integration
- Implemented Node.js/Express backend
- Added SQLite database with proper schema
- Created RESTful API endpoints
- Implemented authentication system

### Phase 3: Role-Based Access Control
- Added user roles (Admin, Employee, User)
- Implemented permission-based UI rendering
- Created role-specific workflows
- Added user management capabilities

### Phase 4: Enhanced User Experience
- Implemented persistent login sessions
- Added responsive design for mobile/tablet
- Created quick entry/exit workflows for employees
- Added real-time notifications and alerts

### Phase 5: Advanced Features
- Stock movement tracking and audit trails
- Dashboard analytics and reporting
- Supplier management system
- Advanced search and filtering

## 🛠️ API Endpoints

### Authentication
- `POST /api/auth/login` - User authentication
- `GET /api/users` - Get users (Admin only)
- `POST /api/users` - Create user (Admin only)

### Products
- `GET /api/products` - List all products
- `POST /api/products` - Create product (Admin/Employee)
- `PUT /api/products/:id` - Update product (Admin/Employee)
- `DELETE /api/products/:id` - Delete product (Admin only)

### Categories
- `GET /api/categories` - List categories
- `POST /api/categories` - Create category (Admin/Employee)
- `PUT /api/categories/:id` - Update category (Admin/Employee)
- `DELETE /api/categories/:id` - Delete category (Admin only)

### Stock Management
- `POST /api/stock/move` - Record stock movement
- `GET /api/stock/movements` - Get movement history
- `GET /api/dashboard` - Get dashboard statistics

### Suppliers
- `GET /api/suppliers` - List suppliers
- `POST /api/suppliers` - Create supplier (Admin/Employee)

## 🎨 UI Components

### Key Features
- **Modal System**: Confirmation dialogs and form modals
- **Notification System**: Toast notifications for user feedback
- **Autocomplete**: Smart product search with suggestions
- **Responsive Grid**: Adaptive layouts for different screen sizes
- **Interactive Elements**: Hover effects and smooth transitions

### Design Principles
- **Accessibility**: High contrast colors and clear typography
- **Usability**: Intuitive navigation and clear action buttons
- **Consistency**: Unified design language throughout the app
- **Performance**: Optimized animations and efficient DOM updates

## 🔒 Security Features

- **Password Hashing**: bcrypt for secure password storage
- **Token Authentication**: Simple but effective session management
- **Input Validation**: Server-side validation for all inputs
- **SQL Injection Protection**: Parameterized queries
- **CORS Configuration**: Controlled cross-origin requests

## 📈 Performance Optimizations

- **Database Indexing**: Optimized queries for large datasets
- **Client-Side Caching**: localStorage for user sessions
- **Efficient DOM Updates**: Minimal re-rendering
- **Lazy Loading**: On-demand component loading
- **Responsive Images**: Optimized for different screen sizes

## 🧪 Testing

### Manual Testing Checklist
- [ ] User authentication and role-based access
- [ ] Product CRUD operations
- [ ] Stock entry/exit workflows
- [ ] Responsive design on different devices
- [ ] Persistent login functionality
- [ ] Error handling and validation
- [ ] Mobile navigation and touch interactions

## 🚀 Deployment

### Production Considerations
1. **Environment Variables**: Set production database and API keys
2. **HTTPS**: Enable SSL/TLS for secure communication
3. **Database Backup**: Implement regular backup strategies
4. **Monitoring**: Add logging and error tracking
5. **Performance**: Optimize for production load

### Docker Deployment (Optional)
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm install --production
COPY backend/ .
EXPOSE 3000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.


## 🙏 Acknowledgments

- **4Tek-Advisor.com** for creating this comprehensive inventory management solution
- Tailwind CSS for the utility-first CSS framework
- Better-SQLite3 for reliable database operations
- Express.js for the robust web framework
- All contributors who helped improve the system

## 📞 Support

For support and questions:
- Create an issue in the GitHub repository
- Contact **fortek-advisor.com** development team
- Visit [https://fortek-advisor.com/](https://fortek-advisor.com/) for more information
- Check the documentation and FAQ

---

**Inventory Management System** - Simplifying warehouse operations with modern technology and user-friendly design.
