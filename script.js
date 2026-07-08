// Clase para gestionar el almacenamiento local
class StockManager {
    constructor() {
        this.products = this.loadProducts();
        this.movements = this.loadMovements();
    }

    // Cargar productos desde localStorage
    loadProducts() {
        const saved = localStorage.getItem('products');
        return saved ? JSON.parse(saved) : [];
    }

    // Cargar movimientos desde localStorage
    loadMovements() {
        const saved = localStorage.getItem('movements');
        return saved ? JSON.parse(saved) : [];
    }

    // Guardar productos en localStorage
    saveProducts() {
        localStorage.setItem('products', JSON.stringify(this.products));
    }

    // Guardar movimientos en localStorage
    saveMovements() {
        localStorage.setItem('movements', JSON.stringify(this.movements));
    }

    // Agregar un nuevo producto
    addProduct(product) {
        product.id = Date.now();
        product.createdAt = new Date().toISOString();
        this.products.push(product);
        this.saveProducts();
        return product;
    }

    // Actualizar un producto
    updateProduct(id, updates) {
        const product = this.products.find(p => p.id === id);
        if (product) {
            Object.assign(product, updates);
            this.saveProducts();
        }
        return product;
    }

    // Eliminar un producto
    deleteProduct(id) {
        this.products = this.products.filter(p => p.id !== id);
        this.saveProducts();
    }

    // Registrar movimiento
    addMovement(productId, type, quantity, note = '') {
        const product = this.products.find(p => p.id === productId);
        if (!product) return null;

        let newStock = product.stock;
        if (type === 'entrada') {
            newStock += quantity;
        } else if (type === 'salida') {
            newStock -= quantity;
            if (newStock < 0) newStock = 0;
        } else if (type === 'ajuste') {
            newStock = quantity;
        }

        const movement = {
            id: Date.now(),
            productId,
            productName: product.name,
            type,
            quantity,
            oldStock: product.stock,
            newStock,
            note,
            timestamp: new Date().toISOString()
        };

        product.stock = newStock;
        this.movements.push(movement);
        this.saveProducts();
        this.saveMovements();

        return movement;
    }

    // Obtener productos con stock bajo
    getLowStockProducts() {
        return this.products.filter(p => p.stock <= p.minStock);
    }

    // Obtener movimientos recientes (últimas 10)
    getRecentMovements(limit = 10) {
        return this.movements
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, limit);
    }

    // Obtener movimientos de hoy
    getTodayMovements() {
        const today = new Date().toDateString();
        return this.movements.filter(m => {
            return new Date(m.timestamp).toDateString() === today;
        });
    }

    // Calcular valor total del inventario
    getTotalValue() {
        return this.products.reduce((total, p) => total + (p.stock * p.price), 0);
    }

    // Buscar productos
    searchProducts(query) {
        const q = query.toLowerCase();
        return this.products.filter(p =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            (p.supplier && p.supplier.toLowerCase().includes(q))
        );
    }

    // Ordenar productos
    sortProducts(products, sortBy) {
        const sorted = [...products];
        if (sortBy === 'name') {
            sorted.sort((a, b) => a.name.localeCompare(b.name));
        } else if (sortBy === 'stock') {
            sorted.sort((a, b) => a.stock - b.stock);
        } else if (sortBy === 'price') {
            sorted.sort((a, b) => a.price - b.price);
        }
        return sorted;
    }

    // Exportar a CSV
    exportToCSV() {
        let csv = 'Nombre,Categoría,Stock,Stock Mínimo,Precio Unitario,Valor Total,Proveedor\n';
        this.products.forEach(p => {
            csv += `"${p.name}","${p.category}",${p.stock},${p.minStock},${p.price},"${(p.stock * p.price).toFixed(2)}","${p.supplier || 'N/A'}"\n`;
        });
        return csv;
    }

    // Exportar movimientos a CSV
    exportMovementsToCSV() {
        let csv = 'Producto,Tipo,Cantidad,Stock Anterior,Stock Nuevo,Nota,Fecha\n';
        this.movements.forEach(m => {
            const date = new Date(m.timestamp).toLocaleString('es-ES');
            csv += `"${m.productName}","${m.type}",${m.quantity},${m.oldStock},${m.newStock},"${m.note || ''}","${date}"\n`;
        });
        return csv;
    }
}

// Instancia global del gestor
const manager = new StockManager();

// Variables de la UI
let currentSort = 'name';
let currentSearch = '';

// Inicializar la aplicación
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    updateDashboard();
    renderInventory();
});

// Configurar event listeners
function initializeEventListeners() {
    // Navegación
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.dataset.section;
            switchSection(section);
        });
    });

    // Agregar producto
    document.getElementById('product-form').addEventListener('submit', handleAddProduct);

    // Editar producto
    document.getElementById('edit-form').addEventListener('submit', handleEditProduct);

    // Movimientos
    document.getElementById('movement-form').addEventListener('submit', handleMovement);

    // Búsqueda e ordenamiento
    document.getElementById('search-input').addEventListener('input', (e) => {
        currentSearch = e.target.value;
        renderInventory();
    });

    document.getElementById('sort-select').addEventListener('change', (e) => {
        currentSort = e.target.value;
        renderInventory();
    });

    // Reportes
    document.getElementById('export-csv').addEventListener('click', () => {
        const csv = manager.exportToCSV();
        downloadFile(csv, 'inventario.csv', 'text/csv');
    });

    document.getElementById('export-pdf').addEventListener('click', generatePDF);

    document.getElementById('clear-data').addEventListener('click', () => {
        if (confirm('¿Estás seguro de que deseas eliminar todos los datos? Esta acción no se puede deshacer.')) {
            localStorage.clear();
            manager.products = [];
            manager.movements = [];
            updateDashboard();
            renderInventory();
            showMessage('Todos los datos han sido eliminados');
        }
    });

    // Cerrar modales
    document.querySelectorAll('.close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.target.closest('.modal').classList.remove('active');
        });
    });

    // Cerrar modal al hacer click fuera
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('active');
        }
    });
}

// Cambiar sección
function switchSection(section) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    document.getElementById(section).classList.add('active');
    document.querySelector(`[data-section="${section}"]`).classList.add('active');

    if (section === 'reports') {
        renderReports();
    } else if (section === 'inventory') {
        renderInventory();
    } else if (section === 'dashboard') {
        updateDashboard();
    }
}

// Actualizar dashboard
function updateDashboard() {
    document.getElementById('total-products').textContent = manager.products.length;
    document.getElementById('low-stock-count').textContent = manager.getLowStockProducts().length;
    document.getElementById('total-value').textContent = '$' + manager.getTotalValue().toFixed(2);
    document.getElementById('today-movements').textContent = manager.getTodayMovements().length;

    updateAlerts();
    updateRecentMovements();
}

// Actualizar alertas
function updateAlerts() {
    const container = document.getElementById('alerts-container');
    container.innerHTML = '';

    const lowStockProducts = manager.getLowStockProducts();
    if (lowStockProducts.length > 0) {
        const alert = document.createElement('div');
        alert.className = 'alert warning';
        alert.innerHTML = `
            <span>⚠️</span>
            <span>${lowStockProducts.length} producto(s) con stock bajo: ${lowStockProducts.map(p => p.name).join(', ')}</span>
        `;
        container.appendChild(alert);
    } else {
        const alert = document.createElement('div');
        alert.className = 'alert success';
        alert.innerHTML = `
            <span>✓</span>
            <span>Todos los productos tienen stock suficiente</span>
        `;
        container.appendChild(alert);
    }
}

// Actualizar movimientos recientes
function updateRecentMovements() {
    const container = document.getElementById('recent-movements');
    const recent = manager.getRecentMovements(5);

    if (recent.length === 0) {
        container.innerHTML = '<p style="color: #999;">No hay movimientos registrados</p>';
        return;
    }

    container.innerHTML = recent.map(m => {
        const date = new Date(m.timestamp).toLocaleString('es-ES');
        const icon = m.type === 'entrada' ? '📥' : m.type === 'salida' ? '📤' : '🔧';
        return `
            <div class="movement-item">
                <div class="movement-info">
                    <div class="movement-product">${icon} ${m.productName}</div>
                    <div class="movement-details">
                        ${m.type === 'entrada' ? 'Entrada' : m.type === 'salida' ? 'Salida' : 'Ajuste'}: ${m.quantity} unidades
                        (${m.oldStock} → ${m.newStock})
                    </div>
                    <div class="movement-details" style="font-size: 0.8em;">${date}</div>
                </div>
            </div>
        `;
    }).join('');
}

// Renderizar inventario
function renderInventory() {
    const container = document.getElementById('inventory-list');
    let products = manager.searchProducts(currentSearch);
    products = manager.sortProducts(products, currentSort);

    if (products.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <p>No hay productos para mostrar</p>
            </div>
        `;
        return;
    }

    container.innerHTML = products.map(p => createProductCard(p)).join('');

    // Agregar event listeners a los botones
    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', () => openEditModal(btn.dataset.id));
    });

    document.querySelectorAll('.btn-movement').forEach(btn => {
        btn.addEventListener('click', () => openMovementModal(btn.dataset.id));
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => {
            if (confirm('¿Estás seguro de que deseas eliminar este producto?')) {
                manager.deleteProduct(parseInt(btn.dataset.id));
                updateDashboard();
                renderInventory();
                showMessage('Producto eliminado');
            }
        });
    });
}

// Crear tarjeta de producto
function createProductCard(product) {
    const stockStatus = product.stock > product.minStock ? 'high' : 
                       product.stock > 0 ? 'medium' : 'low';
    const statusText = product.stock > product.minStock ? 'Stock OK' :
                      product.stock > 0 ? 'Stock Bajo' : 'Sin Stock';
    const totalValue = (product.stock * product.price).toFixed(2);

    return `
        <div class="product-card">
            <div class="product-header">
                <div class="product-name">${product.name}</div>
                <span class="product-category">${product.category}</span>
            </div>
            <div class="product-body">
                <div class="product-row">
                    <span class="product-label">Stock:</span>
                    <span class="product-value">${product.stock}</span>
                </div>
                <div class="product-row">
                    <span class="product-label">Mínimo:</span>
                    <span class="product-value">${product.minStock}</span>
                </div>
                <div class="product-row">
                    <span class="product-label">Precio:</span>
                    <span class="product-value">$${product.price.toFixed(2)}</span>
                </div>
                <div class="product-row">
                    <span class="product-label">Total:</span>
                    <span class="product-value">$${totalValue}</span>
                </div>
                ${product.supplier ? `
                    <div class="product-row">
                        <span class="product-label">Proveedor:</span>
                        <span class="product-value">${product.supplier}</span>
                    </div>
                ` : ''}
            </div>
            <div class="stock-status ${stockStatus}">${statusText}</div>
            <div class="product-actions">
                <button class="btn btn-primary btn-small btn-edit" data-id="${product.id}">✏️ Editar</button>
                <button class="btn btn-secondary btn-small btn-movement" data-id="${product.id}">📦 Movimiento</button>
                <button class="btn btn-danger btn-small btn-delete" data-id="${product.id}">🗑️ Eliminar</button>
            </div>
        </div>
    `;
}

// Manejar agregar producto
function handleAddProduct(e) {
    e.preventDefault();

    const product = {
        name: document.getElementById('product-name').value,
        category: document.getElementById('product-category').value,
        stock: parseInt(document.getElementById('product-stock').value),
        minStock: parseInt(document.getElementById('product-min-stock').value),
        price: parseFloat(document.getElementById('product-price').value),
        supplier: document.getElementById('product-supplier').value
    };

    manager.addProduct(product);
    e.target.reset();
    updateDashboard();
    renderInventory();
    switchSection('inventory');
    showMessage('✓ Producto agregado correctamente');
}

// Abrir modal de edición
function openEditModal(id) {
    const product = manager.products.find(p => p.id === parseInt(id));
    if (!product) return;

    document.getElementById('edit-product-id').value = product.id;
    document.getElementById('edit-product-name').value = product.name;
    document.getElementById('edit-product-stock').value = product.stock;
    document.getElementById('edit-product-min-stock').value = product.minStock;
    document.getElementById('edit-product-price').value = product.price;

    document.getElementById('edit-modal').classList.add('active');
}

// Manejar edición de producto
function handleEditProduct(e) {
    e.preventDefault();

    const id = parseInt(document.getElementById('edit-product-id').value);
    manager.updateProduct(id, {
        name: document.getElementById('edit-product-name').value,
        stock: parseInt(document.getElementById('edit-product-stock').value),
        minStock: parseInt(document.getElementById('edit-product-min-stock').value),
        price: parseFloat(document.getElementById('edit-product-price').value)
    });

    document.getElementById('edit-modal').classList.remove('active');
    updateDashboard();
    renderInventory();
    showMessage('✓ Producto actualizado');
}

// Abrir modal de movimiento
function openMovementModal(id) {
    document.getElementById('movement-product-id').value = id;
    document.getElementById('movement-quantity').value = '';
    document.getElementById('movement-note').value = '';
    document.getElementById('movement-type').value = 'salida';
    document.getElementById('movement-modal').classList.add('active');
}

// Manejar movimiento
function handleMovement(e) {
    e.preventDefault();

    const productId = parseInt(document.getElementById('movement-product-id').value);
    const type = document.getElementById('movement-type').value;
    const quantity = parseInt(document.getElementById('movement-quantity').value);
    const note = document.getElementById('movement-note').value;

    manager.addMovement(productId, type, quantity, note);
    document.getElementById('movement-modal').classList.remove('active');
    updateDashboard();
    renderInventory();
    showMessage('✓ Movimiento registrado');
}

// Renderizar reportes
function renderReports() {
    const container = document.getElementById('reports-container');

    if (manager.products.length === 0) {
        container.innerHTML = '<p style="color: #999;">No hay productos para reportar</p>';
        return;
    }

    let html = '<div class="reports-table"><table>';
    html += `
        <thead>
            <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Stock</th>
                <th>Mínimo</th>
                <th>Precio Unit.</th>
                <th>Valor Total</th>
                <th>Proveedor</th>
            </tr>
        </thead>
        <tbody>
    `;

    manager.products.forEach(p => {
        const total = (p.stock * p.price).toFixed(2);
        html += `
            <tr>
                <td>${p.name}</td>
                <td>${p.category}</td>
                <td>${p.stock}</td>
                <td>${p.minStock}</td>
                <td>$${p.price.toFixed(2)}</td>
                <td>$${total}</td>
                <td>${p.supplier || 'N/A'}</td>
            </tr>
        `;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
}

// Generar PDF
function generatePDF() {
    showMessage('✓ PDF: Requiere backend. Usa la exportación CSV por ahora.');
}

// Mostrar mensaje
function showMessage(msg) {
    const message = document.createElement('div');
    message.className = 'success-message';
    message.textContent = msg;
    document.querySelector('main').insertBefore(message, document.querySelector('main').firstChild);

    setTimeout(() => message.remove(), 3000);
}

// Descargar archivo
function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    showMessage(`✓ ${filename} descargado`);
}
