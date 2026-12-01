(() => {
  'use strict';
  console.info('Alma y Gracia • versión final revisada 2026-11-30');

  const cfg = window.ALMA_CONFIG || {};
  const hasSupabase = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  const db = hasSupabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const $ = id => document.getElementById(id);
  const placeholder = 'assets/zapato.svg';
  const categories = ['Stilettos', 'Tacones', 'Baletas', 'Balerinas', 'Sandalias', 'Botas', 'Tenis', 'Otros'];
  const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: cfg.moneda || 'COP', maximumFractionDigits: 0 }).format(Number(value) || 0);
  let products = [], favorites = [], editingImage = '', activeAdmin = false, toastTimer;
  let variantsCache = [], variantProductsCache = [], inventoryCache = [], suppliersCache = [];

  const demoProducts = [
    { id: 'demo-1', name: 'Stiletto Esencia', category: 'Stilettos', price: 159900, sizes: '35, 36, 37, 38', description: 'Elegancia en cada detalle.', featured: true, available: true, image_url: '' },
    { id: 'demo-2', name: 'Balerina Encanto', category: 'Balerinas', price: 119900, sizes: '36, 37, 38, 39', description: 'Comodidad con estilo.', featured: false, available: true, image_url: '' },
    { id: 'demo-3', name: 'Tacón Gracia', category: 'Tacones', price: 179900, sizes: '35, 37, 38', description: 'Para momentos especiales.', featured: true, available: true, image_url: '' },
    { id: 'demo-4', name: 'Sandalia Alma', category: 'Sandalias', price: 139900, sizes: '35, 36, 38', description: 'Diseño delicado y versátil.', featured: false, available: true, image_url: '' }
  ];

  function toast(message) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function photo(src) {
    const img = make('img');
    img.src = src || placeholder;
    img.alt = 'Fotografía del producto';
    img.loading = 'lazy';
    img.onerror = () => { img.onerror = null; img.src = placeholder; };
    return img;
  }
  function setText(id, value) { const el = $(id); if (el) el.textContent = value; }
  function setMessage(id, value) { setText(id, value); }
  function safeError(error) { return error?.message || 'Ocurrió un error inesperado.'; }
  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  // Paneles laterales y WhatsApp
  function openPanel(id) {
    if (!$('overlay') || !$(id)) return;
    $('overlay').hidden = false;
    $(id).classList.add('open');
    $(id).setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closePanels() {
    ['cartPanel', 'adminPanel', 'whatsappPanel'].forEach(id => {
      if ($(id)) { $(id).classList.remove('open'); $(id).setAttribute('aria-hidden', 'true'); }
    });
    if ($('overlay')) $('overlay').hidden = true;
    document.body.style.overflow = '';
  }
  $('overlay')?.addEventListener('click', closePanels);
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', closePanels));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closePanels(); });
  $('cartButton')?.addEventListener('click', () => { renderFavorites(); openPanel('cartPanel'); });
  $('adminButton')?.addEventListener('click', () => openPanel('adminPanel'));
  $('year') && ($('year').textContent = new Date().getFullYear());
  if (cfg.instagram && $('instagramLink')) { $('instagramLink').href = cfg.instagram; $('instagramLink').hidden = false; }

  function openWhatsApp(message) {
    const contacts = Array.isArray(cfg.whatsapp) ? cfg.whatsapp : (cfg.whatsapp ? [{ label: 'WhatsApp', number: cfg.whatsapp }] : []);
    const valid = contacts.filter(contact => contact && /^\d{10,15}$/.test(String(contact.number || '')));
    if (!valid.length) return toast('Configura los números de WhatsApp en config.js.');
    const choices = $('whatsappChoices');
    if (!choices) return;
    choices.replaceChildren();
    valid.forEach((contact, index) => {
      const link = make('a', 'primary-button full whatsapp-choice');
      const copy = make('span', 'whatsapp-choice-copy');
      copy.append(make('strong', '', contact.label || `WhatsApp ${index + 1}`), make('small', '', contact.description || 'Atención personalizada'));
      link.append(make('span', 'whatsapp-choice-icon', '◉'), copy, make('span', 'whatsapp-choice-arrow', '↗'));
      link.href = `https://wa.me/${contact.number}?text=${encodeURIComponent(message)}`;
      link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.addEventListener('click', closePanels);
      choices.append(link);
    });
    openPanel('whatsappPanel');
  }
  $('whatsappLink')?.addEventListener('click', event => { event.preventDefault(); openWhatsApp('Hola, quisiera información sobre los zapatos de Alma y Gracia.'); });

  // Catálogo y favoritos
  function renderProducts() {
    if (!$('products')) return;
    const query = ($('search')?.value || '').trim().toLocaleLowerCase('es');
    const category = $('filter')?.value || '';
    const visible = products.filter(product => product.available && (!category || product.category === category) && `${product.name} ${product.description || ''} ${product.sizes || ''}`.toLocaleLowerCase('es').includes(query));
    $('products').replaceChildren();
    if ($('catalogMessage')) {
      $('catalogMessage').hidden = visible.length > 0;
      $('catalogMessage').textContent = products.length ? 'No encontramos zapatos con esos filtros.' : 'Muy pronto encontrarás nuestra colección aquí.';
    }
    visible.forEach(product => {
      const card = make('article', 'product-card');
      const media = make('div', 'product-media'); media.append(photo(product.image_url));
      if (product.featured) media.append(make('span', 'pill', 'DESTACADO'));
      const body = make('div', 'product-body');
      body.append(make('div', 'product-category', product.category), make('h3', '', product.name), make('div', 'product-price', money(product.price)), make('div', 'product-sizes', product.sizes ? `Tallas: ${product.sizes}` : 'Consulta tallas disponibles'));
      const button = make('button', 'add-btn', favorites.some(item => item.id === product.id) ? '♥ En favoritos' : '♡ Añadir a favoritos');
      button.type = 'button';
      button.addEventListener('click', () => {
        if (!favorites.some(item => item.id === product.id)) favorites.push(product);
        setText('cartCount', favorites.length);
        button.textContent = '♥ En favoritos';
        toast('Añadido a tus favoritos ♡');
      });
      body.append(button); card.append(media, body); $('products').append(card);
    });
  }
  function renderFavorites() {
    const list = $('cartItems'); if (!list) return;
    list.replaceChildren();
    if (!favorites.length) list.append(make('p', 'muted', 'Aún no has elegido zapatos. Explora nuestra colección y guarda tus favoritos.'));
    favorites.forEach(product => {
      const row = make('div', 'cart-row'), info = make('div', 'cart-row-info');
      const remove = make('button', 'remove-btn', 'Quitar'); remove.type = 'button';
      remove.addEventListener('click', () => { favorites = favorites.filter(item => item.id !== product.id); setText('cartCount', favorites.length); renderFavorites(); renderProducts(); });
      info.append(make('strong', '', product.name), make('small', '', money(product.price)), remove);
      row.append(photo(product.image_url), info); list.append(row);
    });
    setText('cartTotal', money(favorites.reduce((sum, product) => sum + Number(product.price || 0), 0)));
  }
  $('search')?.addEventListener('input', renderProducts);
  $('filter')?.addEventListener('change', renderProducts);
  $('orderButton')?.addEventListener('click', () => {
    if (!favorites.length) return toast('Primero agrega algún zapato a tus favoritos.');
    const total = favorites.reduce((sum, product) => sum + Number(product.price || 0), 0);
    openWhatsApp(`Hola, Alma y Gracia. Quiero consultar estos zapatos:\n${favorites.map(product => `- ${product.name} (${money(product.price)})`).join('\n')}\nTotal estimado: ${money(total)}\n¿Me confirman disponibilidad y tallas?`);
  });

  // Acceso y productos
  async function isAdmin() {
    if (!db) return false;
    const { data: { user }, error: userError } = await db.auth.getUser();
    if (userError || !user) return false;
    const { data, error } = await db.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
    if (error) console.error('Verificación de administrador:', error);
    return Boolean(data);
  }
  async function loadProducts() {
    if (!db) {
      try { products = JSON.parse(localStorage.getItem('alma_demo_products') || 'null') || demoProducts; }
      catch { products = demoProducts; }
      renderProducts(); return;
    }
    const { data, error } = await db.from('products').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('Error cargando productos:', error);
      setMessage('catalogMessage', 'No se pudo cargar el catálogo. Revisa la configuración y los permisos de Supabase.');
      if ($('catalogMessage')) $('catalogMessage').hidden = false;
      return;
    }
    products = data || []; renderProducts();
    if (activeAdmin) renderAdminProducts();
  }
  async function refreshAdmin() {
    activeAdmin = await isAdmin();
    if ($('adminLogin')) $('adminLogin').hidden = activeAdmin;
    if ($('adminWorkspace')) $('adminWorkspace').hidden = !activeAdmin;
    if (activeAdmin) {
      const { data: { user } } = await db.auth.getUser();
      setText('loggedEmail', user?.email || 'Administrador');
      await loadProducts();
      await loadDashboardStats();
      showAdminView('dashboard');
    }
  }
  $('loginForm')?.addEventListener('submit', async event => {
    event.preventDefault(); setMessage('loginMessage', '');
    if (!db) return setMessage('loginMessage', 'Primero conecta Supabase en config.js.');
    const { error } = await db.auth.signInWithPassword({ email: $('loginEmail').value.trim(), password: $('loginPassword').value });
    if (error) return setMessage('loginMessage', 'No se pudo iniciar sesión. Verifica tus credenciales.');
    await refreshAdmin();
    if (!activeAdmin) { await db.auth.signOut(); setMessage('loginMessage', 'Esta cuenta no está autorizada como administradora.'); }
  });
  $('logoutButton')?.addEventListener('click', async () => {
    if (db) await db.auth.signOut();
    activeAdmin = false;
    if ($('adminLogin')) $('adminLogin').hidden = false;
    if ($('adminWorkspace')) $('adminWorkspace').hidden = true;
    resetProductForm(); await loadProducts(); toast('Sesión cerrada.');
  });
  function renderProductSupplierOptions(selectedId = '') {
    const select = $('productSupplier');
    if (!select) return;
    const previous = selectedId || select.value || '';
    select.replaceChildren();
    const empty = make('option', '', 'Sin proveedor asignado');
    empty.value = '';
    select.append(empty);
    suppliersCache.forEach(supplier => {
      const option = make('option', '', `${supplier.name}${supplier.active ? '' : ' (Inactivo)'}`);
      option.value = supplier.id;
      select.append(option);
    });
    select.value = previous;
  }

  function resetProductForm() {
    $('productForm')?.reset(); if ($('productId')) $('productId').value = '';
    if ($('productAvailable')) $('productAvailable').checked = true;
    editingImage = ''; setText('formTitle', 'Agregar un producto'); setText('saveButton', 'Guardar producto');
    if ($('cancelEdit')) $('cancelEdit').hidden = true; setMessage('adminMessage', '');
  }
  $('cancelEdit')?.addEventListener('click', resetProductForm);
  function renderAdminProducts() {
    const list = $('adminList'); if (!list) return;
    list.replaceChildren();
    if (!products.length) list.append(make('p', 'muted', 'Aún no hay productos. Agrega el primero con el formulario.'));
    products.forEach(product => {
      const row = make('div', 'admin-item'), content = make('main'), actions = make('div', 'admin-actions');
      content.append(make('strong', '', product.name), make('small', '', `${money(product.price)} · ${product.available ? 'Visible' : 'Oculto'}`));
      const edit = make('button', '', 'Editar'), remove = make('button', '', product.available ? 'Ocultar' : 'Publicar'); edit.type = remove.type = 'button';
      edit.addEventListener('click', () => {
        $('productId').value = product.id; $('productName').value = product.name;
        $('productCategory').value = categories.includes(product.category) ? product.category : 'Otros';
        $('productPrice').value = product.price; $('productSizes').value = product.sizes || '';
        $('productDescription').value = product.description || ''; $('productFeatured').checked = Boolean(product.featured);
        $('productAvailable').checked = Boolean(product.available); $('productSupplier').value = product.supplier_id || ''; editingImage = product.image_url || '';
        setText('formTitle', 'Editar producto'); setText('saveButton', 'Guardar cambios'); $('cancelEdit').hidden = false;
        $('productForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      remove.addEventListener('click', async () => {
        if (!activeAdmin || !confirm(product.available ? `¿Ocultar "${product.name}" del catálogo? Se conservarán las variantes y los movimientos.` : `¿Publicar "${product.name}" en el catálogo?`)) return;
        const { error } = await db.from('products').update({ available: !product.available }).eq('id', product.id);
        if (error) return toast(`No se pudo actualizar el producto: ${safeError(error)}`);
        favorites = favorites.filter(item => item.id !== product.id); setText('cartCount', favorites.length);
        await loadProducts(); await loadDashboardStats(); toast(product.available ? 'Producto oculto.' : 'Producto publicado.');
      });
      actions.append(edit, remove); row.append(photo(product.image_url), content, actions); list.append(row);
    });
  }
  $('productForm')?.addEventListener('submit', async event => {
    event.preventDefault(); if (!db || !activeAdmin) return;
    const button = $('saveButton'); button.disabled = true; button.textContent = 'Guardando...'; setMessage('adminMessage', '');
    try {
      let imageUrl = editingImage; const file = $('productImage')?.files?.[0];
      if (file) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error('Solo se aceptan JPG, PNG y WebP.');
        if (file.size > 5 * 1024 * 1024) throw Error('La fotografía supera 5 MB.');
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await db.storage.from('product-images').upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        imageUrl = db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      }
      const item = { name: $('productName').value.trim(), category: $('productCategory').value, price: Number($('productPrice').value), sizes: $('productSizes').value.trim(), description: $('productDescription').value.trim(), image_url: imageUrl || '', featured: $('productFeatured').checked, available: $('productAvailable').checked, supplier_id: $('productSupplier')?.value || null };
      if (!item.name || !Number.isFinite(item.price) || item.price < 0) throw Error('Revisa el nombre y el precio.');
      const id = $('productId').value;
      const result = id ? await db.from('products').update(item).eq('id', id) : await db.from('products').insert(item);
      if (result.error) throw result.error;
      resetProductForm(); await loadProducts(); await loadDashboardStats();
      setMessage('adminMessage', 'Producto guardado correctamente.'); toast('El catálogo se actualizó.');
    } catch (error) { console.error(error); setMessage('adminMessage', `No se pudo guardar: ${safeError(error)}`); }
    finally { button.disabled = false; button.textContent = $('productId').value ? 'Guardar cambios' : 'Guardar producto'; }
  });

  // Proveedores
  function resetSupplierForm() {
    $('supplierForm')?.reset(); if ($('supplierId')) $('supplierId').value = '';
    if ($('supplierActive')) $('supplierActive').checked = true;
    setText('supplierSaveButton', 'Guardar proveedor'); if ($('supplierCancelButton')) $('supplierCancelButton').hidden = true;
    setMessage('supplierMessage', '');
  }
  async function loadSuppliers() {
    const list = $('supplierList'); if (!list) return;
    if (!db || !activeAdmin) { list.textContent = 'Inicia sesión como administradora.'; return; }
    list.textContent = 'Cargando proveedores...';
    const { data, error } = await db.from('suppliers').select('*').order('created_at', { ascending: false });
    if (error) { console.error(error); list.textContent = `No se pudieron cargar los proveedores: ${safeError(error)}`; return; }
    suppliersCache = data || []; renderSuppliers(); renderProductSupplierOptions();
  }
  function renderSuppliers() {
    const list = $('supplierList'); if (!list) return; list.replaceChildren();
    if (!suppliersCache.length) return list.append(make('p', 'muted', 'Aún no tienes proveedores registrados.'));
    suppliersCache.forEach(supplier => {
      const row = make('div', 'admin-item'), content = make('main'), actions = make('div', 'admin-actions');
      content.append(make('strong', '', supplier.name), make('small', '', `Contacto: ${supplier.contact_name || 'No registrado'}`), make('small', '', `WhatsApp: ${supplier.whatsapp || 'No registrado'}`), make('small', '', `Ciudad: ${supplier.city || 'No registrada'}`), make('small', '', `Líneas: ${supplier.lines || 'No registradas'}`), make('small', '', `Instagram: ${supplier.instagram || 'No registrado'}`), make('small', '', supplier.active ? 'Activo' : 'Inactivo'));
      const edit = make('button', '', 'Editar'), remove = make('button', '', supplier.active ? 'Desactivar' : 'Reactivar'); edit.type = remove.type = 'button';
      edit.addEventListener('click', () => {
        $('supplierId').value = supplier.id; $('supplierName').value = supplier.name || '';
        $('supplierContact').value = supplier.contact_name || ''; $('supplierWhatsapp').value = supplier.whatsapp || ''; $('supplierCity').value = supplier.city || '';
        $('supplierLines').value = supplier.lines || ''; $('supplierInstagram').value = supplier.instagram || ''; $('supplierNotes').value = supplier.notes || '';
        $('supplierActive').checked = Boolean(supplier.active); setText('supplierSaveButton', 'Guardar cambios'); $('supplierCancelButton').hidden = false;
        $('supplierForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      remove.addEventListener('click', async () => {
        if (!confirm(`¿${supplier.active ? 'Desactivar' : 'Reactivar'} al proveedor ${supplier.name}?`)) return;
        const { error } = await db.from('suppliers').update({ active: !supplier.active }).eq('id', supplier.id);
        if (error) return toast(`No se pudo modificar el estado: ${safeError(error)}`);
        await loadSuppliers(); await loadDashboardStats(); toast(supplier.active ? 'Proveedor desactivado.' : 'Proveedor reactivado.');
      });
      actions.append(edit, remove); row.append(content, actions); list.append(row);
    });
  }
  $('supplierForm')?.addEventListener('submit', async event => {
    event.preventDefault(); if (!db || !activeAdmin) return;
    const button = $('supplierSaveButton'); button.disabled = true; setText('supplierSaveButton', 'Guardando...');
    try {
      const item = { name: $('supplierName').value.trim(), contact_name: $('supplierContact').value.trim(), whatsapp: $('supplierWhatsapp').value.trim(), city: $('supplierCity').value.trim(), lines: $('supplierLines').value.trim(), instagram: $('supplierInstagram').value.trim(), notes: $('supplierNotes').value.trim(), active: $('supplierActive').checked };
      if (!item.name) throw Error('El nombre del proveedor es obligatorio.');
      const id = $('supplierId').value;
      const result = id ? await db.from('suppliers').update(item).eq('id', id) : await db.from('suppliers').insert(item);
      if (result.error) throw result.error;
      resetSupplierForm(); await loadSuppliers(); await loadDashboardStats(); setMessage('supplierMessage', 'Proveedor guardado correctamente.'); toast('Proveedor guardado.');
    } catch (error) { console.error(error); setMessage('supplierMessage', `No se pudo guardar: ${safeError(error)}`); }
    finally { button.disabled = false; setText('supplierSaveButton', $('supplierId').value ? 'Guardar cambios' : 'Guardar proveedor'); }
  });
  $('supplierCancelButton')?.addEventListener('click', resetSupplierForm);

  // Variantes
  function resetVariantForm() {
    $('variantForm')?.reset(); if ($('variantId')) $('variantId').value = '';
    if ($('variantStock')) { $('variantStock').value = '0'; $('variantStock').disabled = false; }
    if ($('variantActive')) $('variantActive').checked = true;
    setText('variantSave', 'Guardar variante'); if ($('variantCancel')) $('variantCancel').hidden = true;
    setMessage('variantMessage', '');
  }
  async function loadVariants() {
    const container = $('variantsContent'); if (!container) return;
    if (!db || !activeAdmin) { container.textContent = 'No hay conexión o autorización.'; return; }
    container.innerHTML = `
      <form id="variantForm">
        <input id="variantId" type="hidden">
        <label>Producto *<select id="variantProduct" required></select></label>
        <label>Color *<input id="variantColor" required maxlength="60" placeholder="Ej. Vino"></label>
        <label>Talla *<input id="variantSize" required maxlength="20" placeholder="Ej. 37"></label>
        <label>SKU<input id="variantSku" maxlength="100" placeholder="Se genera automáticamente"></label>
        <label>Existencias iniciales *<input id="variantStock" type="number" min="0" step="1" value="0" required></label>
        <p class="muted">Al editar una variante, las existencias se modifican desde Inventario para conservar el historial de movimientos.</p>
        <label class="check"><input id="variantActive" type="checkbox" checked> Variante activa</label>
        <button id="variantSave" class="primary-button full" type="submit">Guardar variante</button>
        <button id="variantCancel" class="small-button" type="button" hidden>Cancelar edición</button>
        <p id="variantMessage" class="feedback" role="status"></p>
      </form>
      <h3>Variantes registradas</h3><div id="variantList" class="admin-list"></div>`;
    const [productResult, variantResult] = await Promise.all([
      db.from('products').select('id,name').order('name'),
      db.from('product_variants').select('*').order('created_at', { ascending: false })
    ]);
    if (productResult.error || variantResult.error) { const error = productResult.error || variantResult.error; console.error(error); container.textContent = `No se pudieron cargar las variantes: ${safeError(error)}`; return; }
    variantProductsCache = productResult.data || []; variantsCache = variantResult.data || [];
    const select = $('variantProduct');
    variantProductsCache.forEach(product => { const option = document.createElement('option'); option.value = product.id; option.textContent = product.name; select.append(option); });
    renderVariantList();
    $('variantForm').addEventListener('submit', async event => {
      event.preventDefault(); const button = $('variantSave'); button.disabled = true; button.textContent = 'Guardando...';
      try {
        const productId = $('variantProduct').value; const product = variantProductsCache.find(item => item.id === productId);
        if (!product) throw Error('Selecciona un producto.');
        const color = $('variantColor').value.trim(), size = $('variantSize').value.trim(), initialStock = Number($('variantStock').value);
        if (!color || !size) throw Error('Completa el color y la talla.');
        if (!Number.isInteger(initialStock) || initialStock < 0) throw Error('Las existencias deben ser un número entero igual o mayor que cero.');
        const generatedSku = [product.name, color, size].join('-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9-]/g, '-').replace(/-+/g, '-');
        const id = $('variantId').value;
        if (id) {
          const original = variantsCache.find(item => item.id === id);
          if (original?.active && !$('variantActive').checked && Number(original.stock) > 0) throw Error('La variante tiene existencias; ajusta su stock a cero antes de desactivarla.');
          const result = await db.from('product_variants').update({ product_id: productId, color, size, sku: $('variantSku').value.trim() || generatedSku, active: $('variantActive').checked }).eq('id', id);
          if (result.error) throw result.error;
        } else {
          const result = await db.from('product_variants').insert({ product_id: productId, color, size, sku: $('variantSku').value.trim() || generatedSku, stock: 0, active: $('variantActive').checked }).select('id').single();
          if (result.error) throw result.error;
          if (initialStock > 0) {
            const movement = await db.rpc('register_inventory_movement', { p_variant_id: result.data.id, p_movement_type: 'entrada', p_quantity: initialStock, p_note: 'Existencias iniciales al crear la variante.' });
            if (movement.error) throw Error(`Variante creada con stock 0, pero falló la entrada inicial: ${safeError(movement.error)}. Registra las unidades desde Inventario.`);
          }
        }
        await loadVariants(); await loadInventory(); await loadDashboardStats(); toast('Variante guardada correctamente.');
      } catch (error) { console.error(error); setMessage('variantMessage', `No se pudo guardar: ${safeError(error)}`); }
      finally { if ($('variantSave')) { $('variantSave').disabled = false; $('variantSave').textContent = $('variantId')?.value ? 'Guardar cambios' : 'Guardar variante'; } }
    });
    $('variantCancel').addEventListener('click', resetVariantForm);
  }
  function renderVariantList() {
    const list = $('variantList'); if (!list) return; list.replaceChildren();
    if (!variantsCache.length) return list.append(make('p', 'muted', 'Aún no hay variantes registradas.'));
    variantsCache.forEach(variant => {
      const product = variantProductsCache.find(item => item.id === variant.product_id);
      const row = make('div', 'admin-item'), info = make('main'), actions = make('div', 'admin-actions');
      info.append(make('strong', '', product?.name || 'Producto no encontrado'), make('small', '', `Color: ${variant.color}`), make('small', '', `Talla: ${variant.size}`), make('small', '', `SKU: ${variant.sku || 'Sin SKU'}`), make('small', '', `Stock: ${variant.stock}`), make('small', '', variant.active ? 'Activa' : 'Inactiva'));
      const edit = make('button', 'small-button', 'Editar'), remove = make('button', 'small-button', variant.active ? 'Desactivar' : 'Reactivar'); edit.type = remove.type = 'button';
      edit.addEventListener('click', () => {
        $('variantId').value = variant.id; $('variantProduct').value = variant.product_id; $('variantColor').value = variant.color;
        $('variantSize').value = variant.size; $('variantSku').value = variant.sku || ''; $('variantStock').value = variant.stock;
        $('variantStock').disabled = true; $('variantActive').checked = Boolean(variant.active);
        setText('variantSave', 'Guardar cambios'); $('variantCancel').hidden = false;
        $('variantForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      remove.addEventListener('click', async () => {
        if (!activeAdmin) return;
        if (variant.active && Number(variant.stock) > 0) {
          toast('Esta variante tiene existencias. Realiza primero un ajuste de inventario a cero.');
          return;
        }
        const newState = !variant.active;
        const action = variant.active ? 'desactivar' : 'reactivar';
        if (!confirm(`¿Deseas ${action} esta variante? El historial se conservará.`)) return;
        remove.disabled = true;
        try {
          const { error } = await db.from('product_variants').update({ active: newState }).eq('id', variant.id);
          if (error) throw error;
          await loadVariants();
          await loadInventory();
          await loadDashboardStats();
          toast(newState ? 'Variante reactivada.' : 'Variante desactivada.');
        } catch (error) {
          remove.disabled = false;
          console.error(error);
          toast(`No se pudo cambiar el estado: ${safeError(error)}`);
        }
      });
      actions.append(edit, remove); row.append(info, actions); list.append(row);
    });
  }

  // Inventario y registro transaccional de movimientos
  async function loadInventory() {
    const table = $('inventoryTable'); if (!table || !db || !activeAdmin) return;
    table.textContent = 'Cargando inventario...';
    const { data, error } = await db.from('product_variants').select('id,product_id,color,size,sku,stock,active,product:products(name)').order('created_at', { ascending: false });
    if (error) { console.error(error); table.textContent = `No se pudo cargar el inventario: ${safeError(error)}`; return; }
    inventoryCache = data || [];
    const active = inventoryCache.filter(item => item.active);
    const total = active.reduce((sum, item) => sum + Number(item.stock || 0), 0);
    setText('inventoryTotal', total); setText('inventoryVariants', active.length);
    setText('inventoryLow', active.filter(item => Number(item.stock) > 0 && Number(item.stock) <= 2).length);
    setText('inventoryEmpty', active.filter(item => Number(item.stock) === 0).length);
    const select = $('inventoryVariant');
    if (select) {
      const previous = select.value;
      select.replaceChildren(new Option('Seleccionar variante', ''));
      active.forEach(item => select.add(new Option(`${item.product?.name || 'Producto'} · ${item.color} · Talla ${item.size} · Stock: ${item.stock}`, item.id)));
      if (active.some(item => item.id === previous)) select.value = previous;
    }
    table.replaceChildren();
    if (!inventoryCache.length) return table.append(make('p', 'muted', 'Todavía no hay variantes. Primero registra productos y crea sus variantes.'));
    const wrap = make('div', 'ag-table-scroll'), htmlTable = make('table', 'ag-data-table');
    htmlTable.innerHTML = '<thead><tr><th>Producto</th><th>Color</th><th>Talla</th><th>SKU</th><th>Existencias</th><th>Estado</th></tr></thead>';
    const body = document.createElement('tbody');
    inventoryCache.forEach(item => {
      const tr = document.createElement('tr');
      [item.product?.name || 'Producto', item.color, item.size, item.sku || '—', String(item.stock), item.active ? (item.stock <= 0 ? 'Agotado' : item.stock <= 2 ? 'Stock bajo' : 'Disponible') : 'Inactiva'].forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); });
      body.append(tr);
    });
    htmlTable.append(body); wrap.append(htmlTable); table.append(wrap);
  }
  $('inventoryMovementType')?.addEventListener('change', () => {
    const isAdjustment = $('inventoryMovementType').value === 'ajuste';
    if ($('inventoryQuantity')) {
      $('inventoryQuantity').min = isAdjustment ? '0' : '1';
      $('inventoryQuantity').placeholder = isAdjustment ? 'Nuevo total contado (ej. 8)' : 'Ej. 5';
    }
  });
  $('inventoryMovementForm')?.addEventListener('submit', async event => {
    event.preventDefault(); if (!db || !activeAdmin) return;
    const button = $('inventorySaveButton'); button.disabled = true; button.textContent = 'Registrando...'; setMessage('inventoryMessage', '');
    try {
      const variantId = $('inventoryVariant').value, type = $('inventoryMovementType').value;
      const quantity = Number($('inventoryQuantity').value), note = $('inventoryNote').value.trim();
      if (!variantId) throw Error('Selecciona una variante.');
      if (!Number.isInteger(quantity) || quantity < 0 || (type !== 'ajuste' && quantity === 0)) throw Error('Ingresa una cantidad válida. Para entradas y salidas debe ser mayor que cero.');
      const { data, error } = await db.rpc('register_inventory_movement', { p_variant_id: variantId, p_movement_type: type, p_quantity: quantity, p_note: note || null });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      setMessage('inventoryMessage', `Movimiento registrado. Stock anterior: ${result?.stock_before ?? '—'}. Stock actual: ${result?.stock_after ?? '—'}.`);
      $('inventoryMovementForm').reset();
      await loadInventory(); await loadDashboardStats(); await loadRecentMovements();
      toast('Movimiento registrado correctamente.');
    } catch (error) { console.error('Error registrando movimiento:', error); setMessage('inventoryMessage', `No se pudo registrar: ${safeError(error)}`); }
    finally { button.disabled = false; button.textContent = 'Registrar movimiento'; }
  });

  // Movimientos, dashboard y reportes
  async function fetchMovements(limit = 100) {
    return await db.from('inventory_movements').select('id,variant_id,movement_type,quantity,stock_before,stock_after,note,created_at,variant:product_variants(color,size,sku,product:products(name))').order('created_at', { ascending: false }).limit(limit);
  }
  function movementLabel(type) { return ({ entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste' })[type] || type; }
  function renderMovementTable(container, rows) {
    container.replaceChildren();
    if (!rows.length) return container.append(make('p', 'muted', 'No hay movimientos registrados todavía.'));
    const wrap = make('div', 'ag-table-scroll'), table = make('table', 'ag-data-table');
    table.innerHTML = '<thead><tr><th>Fecha</th><th>Producto / variante</th><th>Tipo</th><th>Cantidad</th><th>Stock anterior</th><th>Stock actual</th><th>Observaciones</th></tr></thead>';
    const body = document.createElement('tbody');
    rows.forEach(row => {
      const tr = document.createElement('tr');
      const variant = row.variant || {}, name = variant.product?.name || 'Producto';
      const values = [new Date(row.created_at).toLocaleString('es-CO'), `${name} · ${variant.color || ''} · ${variant.size || ''}`, movementLabel(row.movement_type), row.movement_type === 'ajuste' ? `A ${row.quantity}` : row.quantity, row.stock_before, row.stock_after, row.note || '—'];
      values.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); }); body.append(tr);
    });
    table.append(body); wrap.append(table); container.append(wrap);
  }
  async function loadRecentMovements() {
    const container = $('dashboardRecent'); if (!container || !db || !activeAdmin) return;
    const { data, error } = await fetchMovements(6);
    if (error) { console.error(error); container.textContent = `No se pudo cargar la actividad: ${safeError(error)}`; return; }
    renderMovementTable(container, data || []);
  }
  async function loadMovements() {
    const container = $('movementsContent'); if (!container || !db || !activeAdmin) return;
    container.textContent = 'Cargando historial...';
    const { data, error } = await fetchMovements(250);
    if (error) { console.error(error); container.textContent = `No se pudo cargar el historial: ${safeError(error)}`; return; }
    renderMovementTable(container, data || []);
  }
  async function loadReports() {
    const container = $('reportsContent'); if (!container || !db || !activeAdmin) return;
    container.textContent = 'Generando reportes...';
    const [variants, movements, suppliers] = await Promise.all([
      db.from('product_variants').select('id,color,size,sku,stock,active,product:products(name)'),
      fetchMovements(500),
      db.from('suppliers').select('id').eq('active', true)
    ]);
    const error = variants.error || movements.error || suppliers.error;
    if (error) { console.error(error); container.textContent = `No se pudieron generar los reportes: ${safeError(error)}`; return; }
    const rows = variants.data || [], active = rows.filter(row => row.active);
    const totalUnits = active.reduce((sum, row) => sum + Number(row.stock || 0), 0);
    const low = active.filter(row => Number(row.stock) > 0 && Number(row.stock) <= 2).length;
    const empty = active.filter(row => Number(row.stock) === 0).length;
    const movementRows = movements.data || [];
    const entries = movementRows.filter(row => row.movement_type === 'entrada').length;
    const exits = movementRows.filter(row => row.movement_type === 'salida').length;
    container.replaceChildren();
    const stats = make('div', 'ag-stats');
    [[ 'Unidades actuales', totalUnits ], [ 'Variantes activas', active.length ], [ 'Stock bajo', low ], [ 'Agotadas', empty ], [ 'Proveedores activos', suppliers.count ?? (suppliers.data || []).length ], [ 'Movimientos consultados', movementRows.length ]].forEach(([label, value]) => { const card = make('article', 'ag-stat'); card.append(make('span', '', label), make('strong', '', value)); stats.append(card); });
    container.append(stats, make('p', 'muted', `En los últimos ${movementRows.length} movimientos consultados: ${entries} entradas y ${exits} salidas. Los ajustes se contabilizan por separado.`));
    const title = make('h3', 'ag-section-title', 'Inventario por variante'); container.append(title);
    const inventoryTable = make('div', 'ag-table-scroll');
    const table = make('table', 'ag-data-table'); table.innerHTML = '<thead><tr><th>Producto</th><th>Color</th><th>Talla</th><th>SKU</th><th>Unidades</th><th>Estado</th></tr></thead>';
    const body = document.createElement('tbody');
    rows.forEach(row => { const tr = document.createElement('tr'); [row.product?.name || 'Producto', row.color || '—', row.size || '—', row.sku || '—', row.stock, !row.active ? 'Inactiva' : row.stock <= 0 ? 'Agotada' : row.stock <= 2 ? 'Stock bajo' : 'Disponible'].forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); }); body.append(tr); });
    table.append(body); inventoryTable.append(table); container.append(inventoryTable);
    const exportButton = make('button', 'primary-button', 'Descargar inventario CSV'); exportButton.type = 'button';
    exportButton.addEventListener('click', () => {
      const csvRows = [['Producto', 'Color', 'Talla', 'SKU', 'Stock', 'Activo'], ...rows.map(row => [row.product?.name || '', row.color || '', row.size || '', row.sku || '', row.stock, row.active ? 'Sí' : 'No'])];
      const csv = '\uFEFF' + csvRows.map(row => row.map(value => {
        const text = String(value ?? '');
        const safe = /^[\s]*[=+@-]/.test(text) && !/^-?\d+(?:[.,]\d+)?$/.test(text) ? `\'${text}` : text;
        return `"${safe.replace(/"/g, '""')}"`;
      }).join(';')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      const link = make('a'); link.href = url; link.download = `alma-y-gracia-inventario-${new Date().toISOString().slice(0, 10)}.csv`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
    });
    container.append(exportButton);
  }
  async function loadDashboardStats() {
    if (!db || !activeAdmin) return;
    ['statProducts', 'statVariants', 'statStock', 'statSuppliers'].forEach(id => setText(id, '...'));
    const [productCount, variantCount, supplierCount, stockRows] = await Promise.all([
      db.from('products').select('id', { count: 'exact', head: true }),
      db.from('product_variants').select('id', { count: 'exact', head: true }).eq('active', true),
      db.from('suppliers').select('id', { count: 'exact', head: true }).eq('active', true),
      db.from('product_variants').select('stock').eq('active', true)
    ]);
    const results = [[productCount, 'statProducts'], [variantCount, 'statVariants'], [supplierCount, 'statSuppliers']];
    results.forEach(([result, id]) => setText(id, result.error ? 'Error' : (result.count ?? 0)));
    if (stockRows.error) { console.error(stockRows.error); setText('statStock', 'Error'); }
    else setText('statStock', (stockRows.data || []).reduce((sum, row) => sum + Number(row.stock || 0), 0));
    await loadRecentMovements();
  }

  // Navegación del panel
  function showAdminView(viewName) {
    const target = $('view-' + viewName); if (!target || !activeAdmin) return;
    document.querySelectorAll('#adminWorkspace .ag-view').forEach(section => { section.hidden = section !== target; });
    document.querySelectorAll('#adminWorkspace [data-admin-view]').forEach(button => {
      const selected = button.dataset.adminView === viewName;
      button.classList.toggle('active', selected); button.setAttribute('aria-current', selected ? 'page' : 'false');
    });
    const loaders = { dashboard: loadDashboardStats, products: async () => { await loadSuppliers(); renderProductSupplierOptions(); await loadProducts(); renderAdminProducts(); }, variants: loadVariants, suppliers: loadSuppliers, inventory: loadInventory, movements: loadMovements, reports: loadReports };
    if (loaders[viewName]) loaders[viewName]();
    $('adminPanel')?.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('#adminWorkspace [data-admin-view]').forEach(button => button.addEventListener('click', () => showAdminView(button.dataset.adminView)));
  const adminDate = $('adminDate'); if (adminDate) adminDate.textContent = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

  // Arranque
  loadProducts();
  if (db) refreshAdmin();
  else console.info('Modo demostración: configura Supabase para guardar cambios reales y compartirlos.');
})();
