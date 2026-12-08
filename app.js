(function () {
  "use strict";

  const PRODUCT_KEY = "abc_demo_products_v1";
  const CART_KEY = "abc_demo_cart_v1";
  const WISH_KEY = "abc_demo_wish_v1";
  const ADMIN_SESSION_KEY = "abc_demo_admin_preview";
  const CURRENCY = "₹";

  const defaultProducts = [
    {
      id: "abc-01", name: "The City Blazer", category: "Women", colour: "Ink pinstripe · relaxed fit",
      price: 3499, compareAt: 4499, stock: 8, sizes: ["XS", "S", "M", "L", "XL"], rating: "4.9",
      description: "A clean, easy blazer with a little bit of attitude. Made for everyday plans that turn into something more.",
      image: "https://images.unsplash.com/photo-1600704514770-f2c4d5a4220e?auto=format&fit=crop&w=900&q=82"
    },
    {
      id: "abc-02", name: "Soft Form Midi", category: "Dresses", colour: "Warm sand · soft rib",
      price: 2799, compareAt: 3499, stock: 12, sizes: ["XS", "S", "M", "L"], rating: "4.8",
      description: "A soft, flattering midi dress with a lovely textured finish. One piece, a hundred ways to make it yours.",
      image: "https://images.unsplash.com/photo-1585816443638-f5a9c250c3c3?auto=format&fit=crop&w=900&q=82"
    },
    {
      id: "abc-03", name: "Weekend Zip Jacket", category: "Men", colour: "Toffee brown · easy layers",
      price: 2990, compareAt: 3990, stock: 10, sizes: ["S", "M", "L", "XL"], rating: "4.9",
      description: "The throw-on-and-go layer. A warm brown tone, a comfortable fit, and room for all the plans in between.",
      image: "https://images.unsplash.com/photo-1620228922597-cca58f177310?auto=format&fit=crop&w=900&q=82"
    },
    {
      id: "abc-04", name: "Colour Theory Suit", category: "Women", colour: "Studio print · limited edit",
      price: 4990, compareAt: 6490, stock: 5, sizes: ["XS", "S", "M", "L"], rating: "5.0",
      description: "A statement set for days when blending in is not on the list. Designed to be worn together or apart.",
      image: "https://images.unsplash.com/photo-1719847397144-138ef88f0025?auto=format&fit=crop&w=900&q=82"
    },
    {
      id: "abc-05", name: "Tangerine Day Dress", category: "Dresses", colour: "Citrus orange · soft drape",
      price: 2499, compareAt: 3199, stock: 14, sizes: ["XS", "S", "M", "L", "XL"], rating: "4.7",
      description: "A bright little reset. This easy long-sleeve dress brings colour, comfort, and a bit of sunshine.",
      image: "https://images.unsplash.com/photo-1622080159549-11537bf939e6?auto=format&fit=crop&w=900&q=82"
    },
    {
      id: "abc-06", name: "The New Uniform", category: "Unisex", colour: "Soft neutrals · relaxed set",
      price: 3690, compareAt: 4590, stock: 7, sizes: ["S", "M", "L", "XL"], rating: "4.8",
      description: "A modern, relaxed shape that feels good on day one and every day after. Wear it your way.",
      image: "https://images.unsplash.com/photo-1744374345182-ad26dd573b53?auto=format&fit=crop&w=900&q=82"
    }
  ];

  function safeRead(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getProducts() {
    const saved = safeRead(PRODUCT_KEY, null);
    return Array.isArray(saved) ? saved : defaultProducts.slice();
  }

  function saveProducts(products) {
    return safeWrite(PRODUCT_KEY, products);
  }

  function formatMoney(value) {
    return CURRENCY + Number(value || 0).toLocaleString("en-IN");
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[character];
    });
  }

  function safeImage(value) {
    const source = String(value || "");
    if (/^https:\/\//i.test(source) || /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(source)) {
      return escapeHTML(source);
    }
    return "";
  }

  function percentOff(product) {
    const original = Number(product.compareAt || 0);
    const current = Number(product.price || 0);
    return original > current && current > 0 ? Math.round((1 - current / original) * 100) : 0;
  }

  const isAdmin = new URLSearchParams(window.location.search).has("admin");
  const shopView = document.getElementById("shopView");
  const adminView = document.getElementById("adminView");
  const announcement = document.querySelector(".announcement");

  if (isAdmin) {
    document.body.classList.add("admin-mode");
    shopView.hidden = true;
    adminView.hidden = false;
    announcement.hidden = true;
    initAdmin();
  } else {
    initShop();
  }

  function initShop() {
    const productGrid = document.getElementById("productGrid");
    const emptyProducts = document.getElementById("emptyProducts");
    const filterTabs = Array.from(document.querySelectorAll(".filter-tab"));
    const searchBar = document.getElementById("searchBar");
    const searchInput = document.getElementById("productSearch");
    const overlay = document.getElementById("overlay");
    const cartDrawer = document.getElementById("cartDrawer");
    const productDialog = document.getElementById("productDialog");
    const checkoutDialog = document.getElementById("checkoutDialog");
    const toastElement = document.getElementById("toast");
    const state = { filter: "All", search: "", sort: "featured", selectedSize: "", activeProduct: null, toastTimer: null };

    function readCart() {
      const cart = safeRead(CART_KEY, []);
      return Array.isArray(cart) ? cart : [];
    }

    function readWishes() {
      const wishes = safeRead(WISH_KEY, []);
      return Array.isArray(wishes) ? wishes : [];
    }

    function showToast(message) {
      toastElement.textContent = message;
      toastElement.classList.add("show");
      window.clearTimeout(state.toastTimer);
      state.toastTimer = window.setTimeout(function () { toastElement.classList.remove("show"); }, 2600);
    }

    function renderProducts() {
      let products = getProducts();
      if (state.filter === "Sale") products = products.filter(function (product) { return percentOff(product) > 0; });
      else if (state.filter !== "All") products = products.filter(function (product) { return product.category === state.filter; });

      if (state.search) {
        const query = state.search.toLowerCase();
        products = products.filter(function (product) {
          return [product.name, product.category, product.colour, product.description].join(" ").toLowerCase().includes(query);
        });
      }

      if (state.sort === "price-low") products.sort(function (a, b) { return Number(a.price) - Number(b.price); });
      if (state.sort === "price-high") products.sort(function (a, b) { return Number(b.price) - Number(a.price); });
      if (state.sort === "discount") products.sort(function (a, b) { return percentOff(b) - percentOff(a); });

      productGrid.innerHTML = products.map(function (product) {
        const discount = percentOff(product);
        const wished = readWishes().includes(product.id);
        const image = safeImage(product.image);
        return '<article class="product-card">' +
          '<div class="product-image-wrap">' +
            '<img class="product-image" src="' + image + '" alt="' + escapeHTML(product.name) + '" loading="lazy">' +
            (discount ? '<span class="product-badge">' + discount + '% OFF</span>' : "") +
            '<button class="wish-button' + (wished ? " is-wished" : "") + '" data-wish="' + escapeHTML(product.id) + '" aria-label="Save ' + escapeHTML(product.name) + ' to wishlist">' + (wished ? "♥" : "♡") + '</button>' +
            '<button class="quick-add" data-quick-add="' + escapeHTML(product.id) + '">QUICK ADD&nbsp; +</button>' +
          '</div>' +
          '<div class="product-info">' +
            '<div class="product-meta"><h3 class="product-name">' + escapeHTML(product.name) + '</h3></div>' +
            '<p class="product-colour">' + escapeHTML(product.colour || product.category || "ABC Studio") + '</p>' +
            '<div class="product-price"><span>' + formatMoney(product.price) + '</span>' +
              (discount ? '<span class="old-price">' + formatMoney(product.compareAt) + '</span><span class="discount-note">-' + discount + '%</span>' : "") +
            '</div>' +
            '<div class="product-rating">★★★★★ <span>' + escapeHTML(product.rating || "4.8") + ' / 5</span></div>' +
          '</div>' +
        '</article>';
      }).join("");
      emptyProducts.hidden = products.length > 0;
      productGrid.hidden = products.length === 0;
    }

    function selectFilter(filter) {
      state.filter = filter;
      filterTabs.forEach(function (tab) { tab.classList.toggle("active", tab.dataset.filter === filter); });
      renderProducts();
      const section = document.getElementById("new-arrivals");
      if (section && window.scrollY > section.offsetTop + 500) section.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    filterTabs.forEach(function (tab) {
      tab.addEventListener("click", function () { selectFilter(tab.dataset.filter); });
    });

    document.querySelectorAll("[data-category]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectFilter(button.dataset.category);
        document.getElementById("new-arrivals").scrollIntoView({ behavior: "smooth" });
      });
    });

    document.querySelectorAll("[data-nav-category]").forEach(function (link) {
      link.addEventListener("click", function () {
        window.setTimeout(function () { selectFilter(link.dataset.navCategory); }, 10);
        document.getElementById("mainNav").classList.remove("is-open");
      });
    });

    document.getElementById("sortProducts").addEventListener("change", function (event) {
      state.sort = event.target.value;
      renderProducts();
    });

    document.getElementById("searchToggle").addEventListener("click", function () {
      searchBar.hidden = !searchBar.hidden;
      if (!searchBar.hidden) searchInput.focus();
    });
    document.getElementById("searchClose").addEventListener("click", function () {
      searchBar.hidden = true;
      searchInput.value = "";
      state.search = "";
      renderProducts();
    });
    searchInput.addEventListener("input", function () {
      state.search = searchInput.value.trim();
      renderProducts();
    });

    const menuToggle = document.getElementById("menuToggle");
    menuToggle.addEventListener("click", function () {
      const nav = document.getElementById("mainNav");
      const open = nav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    productGrid.addEventListener("click", function (event) {
      const quickButton = event.target.closest("[data-quick-add]");
      if (quickButton) {
        openProduct(quickButton.dataset.quickAdd);
        return;
      }
      const wishButton = event.target.closest("[data-wish]");
      if (wishButton) {
        const wishes = readWishes();
        const id = wishButton.dataset.wish;
        const next = wishes.includes(id) ? wishes.filter(function (item) { return item !== id; }) : wishes.concat(id);
        safeWrite(WISH_KEY, next);
        renderProducts();
        showToast(next.includes(id) ? "Saved to your favourites." : "Removed from your favourites.");
      }
    });

    function openProduct(id) {
      const product = getProducts().find(function (item) { return item.id === id; });
      if (!product) return;
      state.activeProduct = product;
      state.selectedSize = "";
      const discount = percentOff(product);
      const dialogContent = document.getElementById("productDialogContent");
      const sizes = Array.isArray(product.sizes) && product.sizes.length ? product.sizes : ["One size"];
      dialogContent.innerHTML = '<div class="quick-view">' +
        '<div class="quick-view-photo"><img src="' + safeImage(product.image) + '" alt="' + escapeHTML(product.name) + '"></div>' +
        '<div class="quick-view-info"><p class="eyebrow">' + escapeHTML(product.category || "ABC STUDIO") + ' / THE EDIT</p>' +
        '<h2>' + escapeHTML(product.name) + '</h2><div class="product-price"><span>' + formatMoney(product.price) + '</span>' +
        (discount ? '<span class="old-price">' + formatMoney(product.compareAt) + '</span><span class="discount-note">-' + discount + '%</span>' : "") +
        '</div><p>' + escapeHTML(product.description || "A new favourite, ready for your everyday.") + '</p>' +
        '<label class="size-label">CHOOSE YOUR SIZE</label><div class="size-list">' +
        sizes.map(function (size) { return '<button type="button" class="size-option" data-size="' + escapeHTML(size) + '">' + escapeHTML(size) + '</button>'; }).join("") +
        '</div><button class="button button-dark quick-add-button" id="modalAddButton">Add to bag <span>↗</span></button>' +
        '<p class="product-colour">Free shipping over ₹2,999 · Easy 14-day returns</p></div></div>';
      productDialog.showModal();
      document.body.classList.add("dialog-open");
    }

    document.getElementById("productDialogContent").addEventListener("click", function (event) {
      const sizeButton = event.target.closest("[data-size]");
      if (sizeButton) {
        state.selectedSize = sizeButton.dataset.size;
        document.querySelectorAll(".size-option").forEach(function (button) { button.classList.toggle("selected", button === sizeButton); });
        return;
      }
      if (event.target.closest("#modalAddButton")) {
        if (!state.selectedSize) {
          showToast("Choose a size to add this piece.");
          return;
        }
        addToBag(state.activeProduct, state.selectedSize);
        productDialog.close();
        document.body.classList.remove("dialog-open");
        openCart();
      }
    });

    document.getElementById("dialogClose").addEventListener("click", function () { productDialog.close(); });
    productDialog.addEventListener("close", function () { document.body.classList.remove("dialog-open"); });

    function addToBag(product, size) {
      const cart = readCart();
      const found = cart.find(function (item) { return item.id === product.id && item.size === size; });
      if (found) found.quantity += 1;
      else cart.push({ id: product.id, size: size, quantity: 1 });
      safeWrite(CART_KEY, cart);
      renderCart();
      showToast(product.name + " added to your bag.");
    }

    function renderCart() {
      const cart = readCart();
      const products = getProducts();
      const validCart = cart.filter(function (item) { return products.some(function (product) { return product.id === item.id; }); });
      if (validCart.length !== cart.length) safeWrite(CART_KEY, validCart);
      const detailed = validCart.map(function (item) {
        return { item: item, product: products.find(function (product) { return product.id === item.id; }) };
      }).filter(function (row) { return !!row.product; });
      const quantity = detailed.reduce(function (sum, row) { return sum + Number(row.item.quantity || 0); }, 0);
      const subtotal = detailed.reduce(function (sum, row) { return sum + Number(row.product.price) * Number(row.item.quantity || 0); }, 0);
      document.getElementById("bagCount").textContent = quantity;
      document.getElementById("drawerCount").textContent = "(" + quantity + ")";
      document.getElementById("cartSubtotal").textContent = formatMoney(subtotal);
      document.getElementById("cartItems").innerHTML = detailed.map(function (row) {
        const product = row.product;
        return '<article class="cart-item">' +
          '<img src="' + safeImage(product.image) + '" alt="' + escapeHTML(product.name) + '">' +
          '<div class="cart-item-info"><strong>' + escapeHTML(product.name) + '</strong><small>Size: ' + escapeHTML(row.item.size) + '</small>' +
          '<div class="qty-controls"><button data-cart-action="minus" data-id="' + escapeHTML(product.id) + '" data-size="' + escapeHTML(row.item.size) + '" aria-label="Remove one">−</button><span>' + Number(row.item.quantity) + '</span><button data-cart-action="plus" data-id="' + escapeHTML(product.id) + '" data-size="' + escapeHTML(row.item.size) + '" aria-label="Add one">+</button></div></div>' +
          '<span class="cart-item-price">' + formatMoney(Number(product.price) * Number(row.item.quantity)) + '</span></article>';
      }).join("");
      const empty = detailed.length === 0;
      document.getElementById("cartEmpty").hidden = !empty;
      document.getElementById("cartFooter").hidden = empty;
      document.getElementById("cartItems").hidden = empty;
      const target = 2999;
      const remaining = Math.max(target - subtotal, 0);
      document.getElementById("shippingMessage").textContent = subtotal >= target ? "Lovely — your delivery is on us." : (subtotal ? "You're " + formatMoney(remaining) + " away from free shipping." : "Add something lovely to your bag.");
      document.getElementById("shippingProgress").style.width = Math.min(100, subtotal / target * 100) + "%";
      document.getElementById("checkoutSummary").innerHTML =
        detailed.map(function (row) { return '<div class="checkout-summary-row"><span>' + escapeHTML(row.product.name) + ' × ' + Number(row.item.quantity) + '</span><span>' + formatMoney(Number(row.product.price) * Number(row.item.quantity)) + '</span></div>'; }).join("") +
        '<div class="checkout-summary-row checkout-summary-total"><span>Subtotal</span><span>' + formatMoney(subtotal) + '</span></div>';
    }

    function openCart() {
      renderCart();
      overlay.hidden = false;
      window.requestAnimationFrame(function () { overlay.classList.add("is-open"); cartDrawer.classList.add("is-open"); });
      cartDrawer.setAttribute("aria-hidden", "false");
      document.body.classList.add("dialog-open");
    }

    function closeCart() {
      overlay.classList.remove("is-open");
      cartDrawer.classList.remove("is-open");
      cartDrawer.setAttribute("aria-hidden", "true");
      document.body.classList.remove("dialog-open");
      window.setTimeout(function () { overlay.hidden = true; }, 250);
    }

    document.getElementById("bagButton").addEventListener("click", openCart);
    document.getElementById("closeBag").addEventListener("click", closeCart);
    document.getElementById("continueShopping").addEventListener("click", closeCart);
    overlay.addEventListener("click", closeCart);
    document.addEventListener("keydown", function (event) { if (event.key === "Escape" && cartDrawer.classList.contains("is-open")) closeCart(); });

    document.getElementById("cartItems").addEventListener("click", function (event) {
      const button = event.target.closest("[data-cart-action]");
      if (!button) return;
      const cart = readCart();
      const found = cart.find(function (item) { return item.id === button.dataset.id && item.size === button.dataset.size; });
      if (!found) return;
      if (button.dataset.cartAction === "plus") found.quantity += 1;
      else found.quantity -= 1;
      const nextCart = cart.filter(function (item) { return item.quantity > 0; });
      safeWrite(CART_KEY, nextCart);
      renderCart();
    });

    document.getElementById("checkoutButton").addEventListener("click", function () {
      if (!readCart().length) return;
      checkoutDialog.showModal();
    });
    document.getElementById("checkoutClose").addEventListener("click", function () { checkoutDialog.close(); });
    checkoutDialog.addEventListener("close", function () { document.body.classList.remove("dialog-open"); });
    checkoutDialog.addEventListener("cancel", function () { document.body.classList.remove("dialog-open"); });
    document.getElementById("checkoutButton").addEventListener("click", function () {
      if (readCart().length) document.body.classList.add("dialog-open");
    });
    document.getElementById("finishDemoOrder").addEventListener("click", function () {
      safeWrite(CART_KEY, []);
      checkoutDialog.close();
      closeCart();
      renderCart();
      showToast("Demo order complete — no payment was processed.");
    });

    document.getElementById("viewAllButton").addEventListener("click", function () {
      selectFilter("All");
      window.scrollTo({ top: document.getElementById("new-arrivals").offsetTop, behavior: "smooth" });
    });

    document.getElementById("newsletterForm").addEventListener("submit", function (event) {
      event.preventDefault();
      document.getElementById("newsletterNote").textContent = "You're on the list. (Demo only — no email was saved.)";
      event.target.reset();
    });

    renderProducts();
    renderCart();
  }

  function initAdmin() {
    const login = document.getElementById("adminLogin");
    const dashboard = document.getElementById("adminDashboard");
    const form = document.getElementById("productForm");
    const fileInput = document.getElementById("productPhoto");
    const photoPreview = document.getElementById("photoPreview");
    const uploadZone = document.getElementById("uploadZone");
    let selectedPhoto = "";

    function showDashboard() {
      login.hidden = true;
      dashboard.hidden = false;
      renderInventory();
    }

    function showLogin() {
      login.hidden = false;
      dashboard.hidden = true;
    }

    if (sessionStorage.getItem(ADMIN_SESSION_KEY) === "yes") showDashboard();
    else showLogin();

    document.getElementById("enterAdmin").addEventListener("click", function () {
      sessionStorage.setItem(ADMIN_SESSION_KEY, "yes");
      showDashboard();
    });
    document.getElementById("adminLogout").addEventListener("click", function () {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      showLogin();
    });
    document.getElementById("jumpToProductForm").addEventListener("click", function () {
      document.getElementById("adminProducts").scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById("productName").focus({ preventScroll: true });
    });

    async function usePhoto(file) {
      if (!file) return;
      if (!file.type || !file.type.startsWith("image/")) {
        showAdminMessage("Choose an image file such as JPG or PNG.", true);
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        showAdminMessage("For this demo, choose a photo smaller than 12 MB.", true);
        return;
      }
      try {
        selectedPhoto = await compressImage(file);
        photoPreview.src = selectedPhoto;
        photoPreview.hidden = false;
        showAdminMessage("Photo ready. It will be saved in this browser demo.", false);
      } catch (error) {
        selectedPhoto = "";
        showAdminMessage("That photo could not be opened. Try another one.", true);
      }
    }

    fileInput.addEventListener("change", function () { usePhoto(fileInput.files && fileInput.files[0]); });
    uploadZone.addEventListener("dragover", function (event) {
      event.preventDefault();
      uploadZone.classList.add("drag-over");
    });
    uploadZone.addEventListener("dragleave", function () { uploadZone.classList.remove("drag-over"); });
    uploadZone.addEventListener("drop", function (event) {
      event.preventDefault();
      uploadZone.classList.remove("drag-over");
      usePhoto(event.dataTransfer.files && event.dataTransfer.files[0]);
    });

    function compressImage(file) {
      return new Promise(function (resolve, reject) {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = function () {
          const maxDimension = 1050;
          const ratio = Math.min(1, maxDimension / Math.max(image.width, image.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * ratio));
          canvas.height = Math.max(1, Math.round(image.height * ratio));
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(objectUrl);
          resolve(canvas.toDataURL("image/jpeg", 0.76));
        };
        image.onerror = function () {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Image could not be read."));
        };
        image.src = objectUrl;
      });
    }

    function showAdminMessage(message, isError) {
      const box = document.getElementById("adminFormMessage");
      box.textContent = message;
      box.style.color = isError ? "#b13e2b" : "#557153";
    }

    function clearForm() {
      form.reset();
      document.getElementById("productId").value = "";
      selectedPhoto = "";
      photoPreview.src = "";
      photoPreview.hidden = true;
      document.getElementById("formHeading").textContent = "Add a product";
      document.getElementById("saveProductButton").innerHTML = 'Publish product <span>↗</span>';
      document.getElementById("cancelEdit").hidden = true;
      showAdminMessage("", false);
    }

    function renderInventory() {
      const products = getProducts();
      const stockTotal = products.reduce(function (sum, product) { return sum + Number(product.stock || 0); }, 0);
      document.getElementById("statProducts").textContent = String(products.length).padStart(2, "0");
      document.getElementById("statStock").textContent = String(stockTotal).padStart(2, "0");
      document.getElementById("inventoryTotal").textContent = products.length + (products.length === 1 ? " ITEM" : " ITEMS");
      document.getElementById("adminNavCount").textContent = String(products.length);
      document.getElementById("inventoryList").innerHTML = products.length ? products.map(function (product) {
        const image = safeImage(product.image);
        return '<article class="inventory-row"><img src="' + image + '" alt="" loading="lazy">' +
          '<div class="inventory-info"><strong>' + escapeHTML(product.name) + '</strong><small>' + escapeHTML(product.category) + ' · ' + Number(product.stock || 0) + ' in stock</small>' +
          '<span class="inventory-price">' + formatMoney(product.price) + (percentOff(product) ? ' <span style="color:#b74b32;font-weight:500">-' + percentOff(product) + '%</span>' : "") + '</span></div>' +
          '<div class="inventory-actions"><button type="button" data-edit="' + escapeHTML(product.id) + '">Edit</button><button type="button" data-delete="' + escapeHTML(product.id) + '">Delete</button></div></article>';
      }).join("") : '<p class="inventory-empty">No products yet. Add your first piece using the form.</p>';
    }

    document.getElementById("inventoryList").addEventListener("click", function (event) {
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");
      const products = getProducts();
      if (editButton) {
        const product = products.find(function (item) { return item.id === editButton.dataset.edit; });
        if (!product) return;
        document.getElementById("productId").value = product.id;
        document.getElementById("productName").value = product.name || "";
        document.getElementById("productPrice").value = product.price || "";
        document.getElementById("productCompare").value = product.compareAt || "";
        document.getElementById("productCategory").value = product.category || "Women";
        document.getElementById("productStock").value = product.stock || 0;
        document.getElementById("productSizes").value = Array.isArray(product.sizes) ? product.sizes.join(", ") : "";
        document.getElementById("productDescription").value = product.description || "";
        selectedPhoto = "";
        photoPreview.src = safeImage(product.image);
        photoPreview.hidden = !product.image;
        document.getElementById("formHeading").textContent = "Edit this product";
        document.getElementById("saveProductButton").innerHTML = 'Save changes <span>↗</span>';
        document.getElementById("cancelEdit").hidden = false;
        document.getElementById("adminProducts").scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (deleteButton) {
        const product = products.find(function (item) { return item.id === deleteButton.dataset.delete; });
        if (!product) return;
        if (window.confirm("Remove " + product.name + " from the demo shop?")) {
          const okay = saveProducts(products.filter(function (item) { return item.id !== product.id; }));
          showAdminMessage(okay ? "Product removed from the demo." : "Browser storage is full. Remove a photo and try again.", !okay);
          renderInventory();
        }
      }
    });

    document.getElementById("cancelEdit").addEventListener("click", clearForm);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const products = getProducts();
      const id = document.getElementById("productId").value;
      const existing = products.find(function (product) { return product.id === id; });
      const price = Number(document.getElementById("productPrice").value);
      const compareAt = Number(document.getElementById("productCompare").value || price);
      const name = document.getElementById("productName").value.trim();
      const stock = Number(document.getElementById("productStock").value);
      if (!name || !price || price < 1 || stock < 0) {
        showAdminMessage("Add a name, a valid price, and a stock number.", true);
        return;
      }
      const product = {
        id: existing ? existing.id : "abc-" + Date.now().toString(36),
        name: name,
        category: document.getElementById("productCategory").value,
        colour: existing ? existing.colour : "New from ABC Studio",
        price: price,
        compareAt: compareAt > price ? compareAt : price,
        stock: stock,
        sizes: document.getElementById("productSizes").value.split(",").map(function (size) { return size.trim(); }).filter(Boolean),
        description: document.getElementById("productDescription").value.trim(),
        image: selectedPhoto || (existing && existing.image) || ""
      };
      const next = existing ? products.map(function (item) { return item.id === existing.id ? product : item; }) : [product].concat(products);
      const okay = saveProducts(next);
      if (!okay) {
        showAdminMessage("Browser storage is full. Use a smaller photo or remove an old one.", true);
        return;
      }
      clearForm();
      renderInventory();
      showAdminMessage(existing ? "Changes saved. Refresh the shop preview to see them." : "Published! Your piece is now in the customer shop preview.", false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    function clearPhotoIfReset() {
      if (!document.getElementById("productId").value && !fileInput.files.length) {
        selectedPhoto = "";
        photoPreview.hidden = true;
      }
    }

    form.addEventListener("reset", clearPhotoIfReset);
  }
})();
