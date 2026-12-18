(function () {
  "use strict";

  const tarifas = window.TARIFAS || {
    moneda: "$",
    locale: "es-AR",
    precioPorPagina: 100,
    precioPorPaginaDobleFaz: 75,
    precioEnvio: 2500
  };

  function obtenerPrecioPorPagina(faz) {
    if (faz === "doble" && typeof tarifas.precioPorPaginaDobleFaz === "number") {
      return tarifas.precioPorPaginaDobleFaz;
    }
    return tarifas.precioPorPagina;
  }

  function calcularHojas(paginas, faz) {
    if (paginas <= 0) return 0;
    return faz === "doble" ? Math.ceil(paginas / 2) : paginas;
  }

  const numberFormatter = new Intl.NumberFormat(tarifas.locale || "es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });

  // Estado actual de la cotización
  const state = {
    archivo: null,
    paginas: 0,
    faz: "simple",
    hojas: 0,
    subtotal: 0,
    entrega: "retira"
  };

  // Referencias al DOM
  const dropzone = document.getElementById("dropzone");
  const pdfInput = document.getElementById("pdf-input");
  const statusMessage = document.getElementById("status-message");
  const fileInfo = document.getElementById("file-info");
  const fileNameEl = document.getElementById("file-name");
  const fileSizeEl = document.getElementById("file-size");
  const filePagesEl = document.getElementById("file-pages");
  const changeFileBtn = document.getElementById("change-file-btn");

  const manualPagesBox = document.getElementById("manual-pages-box");
  const manualPagesInput = document.getElementById("manual-pages-input");
  const manualPagesBtn = document.getElementById("manual-pages-btn");

  const quoteSection = document.getElementById("quote-section");
  const fazInputs = document.querySelectorAll('input[name="faz"]');
  const simpleRateLabel = document.getElementById("simple-rate-label");
  const dobleRateLabel = document.getElementById("doble-rate-label");
  const quotePagesEl = document.getElementById("quote-pages");
  const quoteSheetsEl = document.getElementById("quote-sheets");
  const quoteUnitPriceEl = document.getElementById("quote-unit-price");
  const quoteSubtotalEl = document.getElementById("quote-subtotal");
  const startOrderBtn = document.getElementById("start-order-btn");

  const orderSection = document.getElementById("order-section");
  const orderForm = document.getElementById("order-form");
  const customerNameInput = document.getElementById("customer-name");
  const customerPhoneInput = document.getElementById("customer-phone");
  const deliveryInputs = document.querySelectorAll('input[name="entrega"]');
  const addressGroup = document.getElementById("address-group");
  const customerAddressInput = document.getElementById("customer-address");
  const orderSubtotalEl = document.getElementById("order-subtotal");
  const shippingRow = document.getElementById("shipping-row");
  const orderShippingEl = document.getElementById("order-shipping");
  const orderTotalEl = document.getElementById("order-total");
  const formError = document.getElementById("form-error");

  const confirmationSection = document.getElementById("confirmation-section");
  const confirmationDetails = document.getElementById("confirmation-details");
  const newOrderBtn = document.getElementById("new-order-btn");

  function formatearPrecio(valor) {
    return `${tarifas.moneda}${numberFormatter.format(valor)}`;
  }

  function formatearTamano(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function mostrarEstado(texto, esError = false) {
    statusMessage.textContent = texto;
    statusMessage.classList.remove("hidden");
    statusMessage.classList.toggle("error", esError);
  }

  function ocultarEstado() {
    statusMessage.textContent = "";
    statusMessage.classList.add("hidden");
    statusMessage.classList.remove("error");
  }

  function resetearFlujoPedido() {
    orderSection.classList.add("hidden");
    confirmationSection.classList.add("hidden");
    formError.classList.add("hidden");
    formError.textContent = "";
  }

  function reiniciarTodo() {
    state.archivo = null;
    state.paginas = 0;
    state.faz = "simple";
    state.hojas = 0;
    state.subtotal = 0;
    state.entrega = "retira";

    pdfInput.value = "";
    manualPagesInput.value = "";
    const simpleRadio = document.querySelector('input[name="faz"][value="simple"]');
    if (simpleRadio) simpleRadio.checked = true;
    orderForm.reset();
    actualizarVistaEntrega();

    fileInfo.classList.add("hidden");
    manualPagesBox.classList.add("hidden");
    quoteSection.classList.add("hidden");
    resetearFlujoPedido();
    ocultarEstado();
  }

  function actualizarEtiquetasTarifaFaz() {
    simpleRateLabel.textContent = `(${formatearPrecio(obtenerPrecioPorPagina("simple"))} / pág.)`;
    dobleRateLabel.textContent = `(${formatearPrecio(obtenerPrecioPorPagina("doble"))} / pág.)`;
  }

  function recalcularCotizacion() {
    const fazSeleccionada = document.querySelector('input[name="faz"]:checked');
    state.faz = fazSeleccionada ? fazSeleccionada.value : "simple";

    const precioUnitario = obtenerPrecioPorPagina(state.faz);
    state.hojas = calcularHojas(state.paginas, state.faz);
    state.subtotal = state.paginas * precioUnitario;

    filePagesEl.textContent = String(state.paginas);
    quotePagesEl.textContent = String(state.paginas);
    quoteSheetsEl.textContent = String(state.hojas);
    quoteUnitPriceEl.textContent = formatearPrecio(precioUnitario);
    quoteSubtotalEl.textContent = formatearPrecio(state.subtotal);

    actualizarResumenPedido();
  }

  function mostrarCotizacion(paginas) {
    state.paginas = paginas;
    manualPagesBox.classList.add("hidden");
    quoteSection.classList.remove("hidden");
    recalcularCotizacion();
  }

  function actualizarVistaEntrega() {
    const seleccionada = document.querySelector('input[name="entrega"]:checked');
    state.entrega = seleccionada ? seleccionada.value : "retira";
    const esEnvio = state.entrega === "envio";

    addressGroup.classList.toggle("hidden", !esEnvio);
    shippingRow.classList.toggle("hidden", !esEnvio);
    customerAddressInput.required = esEnvio;

    if (!esEnvio) {
      customerAddressInput.value = "";
    }

    actualizarResumenPedido();
  }

  function actualizarResumenPedido() {
    const esEnvio = state.entrega === "envio";
    const costoEnvio = esEnvio ? tarifas.precioEnvio : 0;
    const total = state.subtotal + costoEnvio;

    orderSubtotalEl.textContent = formatearPrecio(state.subtotal);
    orderShippingEl.textContent = formatearPrecio(tarifas.precioEnvio);
    orderTotalEl.textContent = formatearPrecio(total);
  }

  // --- Lectura de páginas del PDF (sin librerías externas) ---

  function extraerRangoDiccionario(texto, posicion) {
    let inicio = -1;
    let profundidad = 0;

    for (let i = posicion; i >= 1; i--) {
      const c1 = texto[i - 1];
      const c2 = texto[i];
      if (c1 === ">" && c2 === ">") {
        profundidad++;
        i--;
      } else if (c1 === "<" && c2 === "<") {
        if (profundidad === 0) {
          inicio = i - 1;
          break;
        }
        profundidad--;
        i--;
      }
    }

    if (inicio === -1) return null;

    let fin = -1;
    profundidad = 0;
    for (let i = inicio; i < texto.length - 1; i++) {
      const c1 = texto[i];
      const c2 = texto[i + 1];
      if (c1 === "<" && c2 === "<") {
        profundidad++;
        i++;
      } else if (c1 === ">" && c2 === ">") {
        profundidad--;
        i++;
        if (profundidad === 0) {
          fin = i + 1;
          break;
        }
      }
    }

    if (fin === -1) return null;
    return {
      dict: texto.slice(inicio, fin),
      inicio,
      fin
    };
  }

  function analizarConteoEnTexto(texto) {
    const regexPages = /\/Type\s*\/Pages\b/g;
    let match;
    let ultimoCountRaiz = null;
    let maxCount = 0;

    while ((match = regexPages.exec(texto)) !== null) {
      const rango = extraerRangoDiccionario(texto, match.index);
      if (!rango) continue;

      const countMatch = rango.dict.match(/\/Count\s+(\d+)\b/);
      if (!countMatch) continue;

      const count = parseInt(countMatch[1], 10);
      if (!Number.isFinite(count) || count <= 0) continue;

      if (count > maxCount) {
        maxCount = count;
      }

      if (!/\/Parent\b/.test(rango.dict)) {
        ultimoCountRaiz = count;
      }
    }

    if (ultimoCountRaiz !== null) {
      return { count: ultimoCountRaiz, esRaiz: true };
    }

    if (maxCount > 0) {
      return { count: maxCount, esRaiz: false };
    }

    return null;
  }

  async function descomprimirFlate(datosComprimidos) {
    if (typeof DecompressionStream === "undefined") {
      return null;
    }

    try {
      const stream = new Blob([datosComprimidos])
        .stream()
        .pipeThrough(new DecompressionStream("deflate"));
      const buffer = await new Response(stream).arrayBuffer();
      return new TextDecoder("latin1").decode(new Uint8Array(buffer));
    } catch {
      return null;
    }
  }

  async function buscarEnObjectStreams(texto, bytes) {
    if (typeof DecompressionStream === "undefined") {
      return null;
    }

    const regexObjStm = /\/Type\s*\/ObjStm\b/g;
    let match;
    let ultimoCountRaiz = null;
    let maxCount = 0;
    let conteoPaginasIndividuales = 0;

    while ((match = regexObjStm.exec(texto)) !== null) {
      const rango = extraerRangoDiccionario(texto, match.index);
      if (!rango || !/\/FlateDecode\b|\/Fl\b/.test(rango.dict)) continue;

      const idxStream = texto.indexOf("stream", rango.fin);
      if (idxStream === -1 || idxStream - rango.fin > 32) continue;

      let inicioDatos = idxStream + 6;
      if (bytes[inicioDatos] === 0x0d && bytes[inicioDatos + 1] === 0x0a) {
        inicioDatos += 2;
      } else if (bytes[inicioDatos] === 0x0a || bytes[inicioDatos] === 0x0d) {
        inicioDatos += 1;
      }

      const lenMatch = rango.dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R\b)/);
      let finDatos = -1;

      if (lenMatch) {
        const len = parseInt(lenMatch[1], 10);
        if (Number.isFinite(len) && len > 0 && inicioDatos + len <= bytes.length) {
          finDatos = inicioDatos + len;
        }
      }

      if (finDatos === -1) {
        const idxEndStream = texto.indexOf("endstream", inicioDatos);
        if (idxEndStream === -1) continue;
        finDatos = idxEndStream;
        while (finDatos > inicioDatos && (bytes[finDatos - 1] === 0x0a || bytes[finDatos - 1] === 0x0d)) {
          finDatos--;
        }
      }

      const descomprimido = await descomprimirFlate(bytes.subarray(inicioDatos, finDatos));
      if (!descomprimido) continue;

      const res = analizarConteoEnTexto(descomprimido);
      if (res) {
        if (res.esRaiz) {
          ultimoCountRaiz = res.count;
        }
        if (res.count > maxCount) {
          maxCount = res.count;
        }
      }

      const paginasMatch = descomprimido.match(/\/Type\s*\/Page(?![s\w])/g);
      if (paginasMatch) {
        conteoPaginasIndividuales += paginasMatch.length;
      }
    }

    if (ultimoCountRaiz !== null) return ultimoCountRaiz;
    if (maxCount > 0) return maxCount;
    if (conteoPaginasIndividuales > 0) return conteoPaginasIndividuales;
    return null;
  }

  async function contarPaginasPDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const cabecera = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));

    if (!cabecera.includes("%PDF-")) {
      throw new Error("El archivo seleccionado no es un PDF válido.");
    }

    const texto = new TextDecoder("latin1").decode(bytes);

    // 1. Buscar directamente en diccionarios sin comprimir
    const directo = analizarConteoEnTexto(texto);
    if (directo && directo.esRaiz) {
      return directo.count;
    }

    // 2. Buscar en Object Streams comprimidos (PDF 1.5+)
    const enStreams = await buscarEnObjectStreams(texto, bytes);
    if (enStreams !== null) {
      return enStreams;
    }

    // 3. Si hubo algún /Count sin confirmar raíz
    if (directo) {
      return directo.count;
    }

    // 4. Último respaldo: contar objetos /Type /Page individuales
    const paginasIndividuales = texto.match(/\/Type\s*\/Page(?![s\w])/g);
    if (paginasIndividuales && paginasIndividuales.length > 0) {
      return paginasIndividuales.length;
    }

    return null;
  }

  async function procesarArchivo(file) {
    if (!file) return;

    resetearFlujoPedido();
    quoteSection.classList.add("hidden");
    manualPagesBox.classList.add("hidden");
    manualPagesInput.value = "";

    const esExtensionPdf = file.name.toLowerCase().endsWith(".pdf");
    const esMimePdf = file.type === "application/pdf";

    if (!esExtensionPdf && !esMimePdf) {
      fileInfo.classList.add("hidden");
      mostrarEstado("Por favor, seleccioná un archivo con formato PDF.", true);
      return;
    }

    state.archivo = file;
    fileNameEl.textContent = file.name;
    fileSizeEl.textContent = formatearTamano(file.size);
    filePagesEl.textContent = "Leyendo...";
    fileInfo.classList.remove("hidden");
    mostrarEstado("Analizando el archivo PDF...");

    try {
      const paginas = await contarPaginasPDF(file);

      if (paginas && paginas > 0) {
        ocultarEstado();
        mostrarCotizacion(paginas);
      } else {
        filePagesEl.textContent = "No detectada";
        mostrarEstado("No pudimos detectar la cantidad de páginas (el PDF puede estar protegido o tener un formato especial).", true);
        manualPagesBox.classList.remove("hidden");
      }
    } catch (error) {
      filePagesEl.textContent = "-";
      fileInfo.classList.add("hidden");
      mostrarEstado(error.message || "Ocurrió un error al leer el PDF.", true);
    }
  }

  // --- Eventos de carga de archivo y Drag & Drop ---

  pdfInput.addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    procesarArchivo(file);
  });

  dropzone.addEventListener("click", (event) => {
    if (event.target.closest("label") || event.target === pdfInput) {
      return;
    }
    pdfInput.click();
  });

  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pdfInput.click();
    }
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", (event) => {
    const files = event.dataTransfer && event.dataTransfer.files;
    if (files && files.length > 0) {
      procesarArchivo(files[0]);
    }
  });

  // Evitar que el navegador abra el PDF si se suelta fuera del área
  document.addEventListener("dragover", (event) => event.preventDefault());
  document.addEventListener("drop", (event) => event.preventDefault());

  changeFileBtn.addEventListener("click", () => {
    pdfInput.value = "";
    pdfInput.click();
  });

  manualPagesBtn.addEventListener("click", () => {
    const valor = parseInt(manualPagesInput.value, 10);
    if (!Number.isFinite(valor) || valor <= 0) {
      mostrarEstado("Ingresá una cantidad de páginas válida (mayor a 0).", true);
      manualPagesInput.focus();
      return;
    }
    ocultarEstado();
    mostrarCotizacion(valor);
  });

  // --- Eventos de cotización y pedido ---

  startOrderBtn.addEventListener("click", () => {
    if (state.paginas <= 0) return;
    confirmationSection.classList.add("hidden");
    orderSection.classList.remove("hidden");
    actualizarVistaEntrega();
    orderSection.scrollIntoView({ behavior: "smooth", block: "start" });
    customerNameInput.focus();
  });

  fazInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (state.paginas > 0) {
        recalcularCotizacion();
      }
    });
  });

  deliveryInputs.forEach((input) => {
    input.addEventListener("change", actualizarVistaEntrega);
  });

  function agregarLineaConfirmacion(contenedor, etiqueta, valor) {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = `${etiqueta}: `;
    p.appendChild(strong);
    p.appendChild(document.createTextNode(valor));
    contenedor.appendChild(p);
  }

  orderForm.addEventListener("submit", (event) => {
    event.preventDefault();
    formError.classList.add("hidden");
    formError.textContent = "";

    const nombre = customerNameInput.value.trim();
    const whatsapp = customerPhoneInput.value.trim();
    const esEnvio = state.entrega === "envio";
    const domicilio = customerAddressInput.value.trim();

    if (!nombre) {
      formError.textContent = "Por favor, ingresá tu nombre.";
      formError.classList.remove("hidden");
      customerNameInput.focus();
      return;
    }

    if (!whatsapp) {
      formError.textContent = "Por favor, ingresá tu número de WhatsApp.";
      formError.classList.remove("hidden");
      customerPhoneInput.focus();
      return;
    }

    if (esEnvio && !domicilio) {
      formError.textContent = "Por favor, ingresá tu domicilio para el envío.";
      formError.classList.remove("hidden");
      customerAddressInput.focus();
      return;
    }

    const costoEnvio = esEnvio ? tarifas.precioEnvio : 0;
    const total = state.subtotal + costoEnvio;

    confirmationDetails.textContent = "";
    agregarLineaConfirmacion(confirmationDetails, "Archivo", state.archivo ? state.archivo.name : "-");
    agregarLineaConfirmacion(confirmationDetails, "Páginas", String(state.paginas));
    agregarLineaConfirmacion(confirmationDetails, "Impresión", state.faz === "doble" ? "Doble faz" : "Simple faz");
    agregarLineaConfirmacion(confirmationDetails, "Hojas a imprimir", String(state.hojas));
    agregarLineaConfirmacion(confirmationDetails, "Cliente", nombre);
    agregarLineaConfirmacion(confirmationDetails, "WhatsApp", whatsapp);
    agregarLineaConfirmacion(confirmationDetails, "Entrega", esEnvio ? "Envío a domicilio" : "Retira en el local");

    if (esEnvio) {
      agregarLineaConfirmacion(confirmationDetails, "Domicilio", domicilio);
      agregarLineaConfirmacion(confirmationDetails, "Subtotal impresión", formatearPrecio(state.subtotal));
      agregarLineaConfirmacion(confirmationDetails, "Precio de envío", formatearPrecio(costoEnvio));
    }

    agregarLineaConfirmacion(confirmationDetails, "Total a pagar", formatearPrecio(total));

    orderSection.classList.add("hidden");
    confirmationSection.classList.remove("hidden");
    confirmationSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  newOrderBtn.addEventListener("click", reiniciarTodo);

  actualizarEtiquetasTarifaFaz();
})();
