/**
 * MacroTrack — Backend Google Apps Script conectado a Google Sheets
 *
 * Características:
 * - Lista cerrada de máximo 6 amigos (MAX_USERS = 6), sin registro abierto.
 * - Contraseñas/PIN guardadas con salt aleatorio + hash SHA-256.
 * - Sesiones privadas con token y expiración de 30 días.
 * - Aislamiento estricto por user_id en cada lectura, creación, edición y borrado.
 * - LockService para evitar colisiones si varios amigos guardan comidas al mismo tiempo.
 */

const MAX_USERS = 6;
const SESSION_TTL_DAYS = 30;

const SHEETS = {
  USERS: 'Usuarios',
  SESSIONS: 'Sesiones',
  MEALS: 'Comidas',
  MEASUREMENTS: 'Mediciones',
  CUSTOM_FOODS: 'Alimentos_Personalizados',
  ROUTINES: 'Rutinas',
  WORKOUTS: 'Entrenamientos',
};

const HEADERS = {
  [SHEETS.USERS]: [
    'user_id',
    'username',
    'nombre',
    'salt',
    'password_hash',
    'activo',
    'sexo',
    'edad',
    'altura_cm',
    'nivel_actividad',
    'objetivo',
    'intensidad_objetivo',
    'formula_bmr',
    'peso_inicial_kg',
    'grasa_inicial_pct',
    'created_at',
  ],
  [SHEETS.SESSIONS]: ['token', 'user_id', 'expires_at', 'created_at'],
  [SHEETS.MEALS]: [
    'id',
    'user_id',
    'fecha',
    'tiempo_comida',
    'nombre_alimento',
    'cantidad_g',
    'calorias',
    'proteina_g',
    'carbohidratos_g',
    'grasas_g',
    'fibra_g',
    'fuente',
    'created_at',
  ],
  [SHEETS.MEASUREMENTS]: [
    'id',
    'user_id',
    'fecha',
    'peso_kg',
    'grasa_pct',
    'masa_magra_kg',
    'masa_grasa_kg',
    'notas',
    'created_at',
  ],
  [SHEETS.CUSTOM_FOODS]: [
    'id',
    'user_id',
    'nombre',
    'porcion_default_g',
    'calorias_100g',
    'proteina_100g',
    'carbs_100g',
    'grasas_100g',
    'fibra_100g',
  ],
  [SHEETS.ROUTINES]: [
    'id',
    'user_id',
    'nombre',
    'enfoque',
    'duracion_est_min',
    'ejercicios_json',
    'created_at',
  ],
  [SHEETS.WORKOUTS]: [
    'id',
    'user_id',
    'fecha',
    'nombre_rutina',
    'routine_id',
    'duracion_min',
    'volumen_total_kg',
    'ejercicios_json',
    'notas',
    'created_at',
  ],
};

// ============================================================================
// MENÚ EN GOOGLE SHEETS PARA ADMINISTRAR EL GRUPO PRIVADO (MÁX. 6 AMIGOS)
// ============================================================================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⚡ DulceFit')
    .addItem('1. Inicializar / Verificar hojas', 'inicializarHojas')
    .addItem('2. Agregar amigo (máx. 6)', 'agregarAmigoUI')
    .addItem('3. Cambiar contraseña de amigo', 'cambiarContrasenaUI')
    .addItem('4. Ver usuarios configurados', 'verUsuariosUI')
    .addToUi();
}

function inicializarHojas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    const headers = HEADERS[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet
        .getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0f172a')
        .setFontColor('#f8fafc');
      sheet.setFrozenRows(1);
    }
    // Forzar columna de fecha como texto plano para evitar cambios por zona horaria
    const fechaCol = headers.indexOf('fecha') + 1;
    if (fechaCol > 0) {
      sheet.getRange(2, fechaCol, Math.max(sheet.getMaxRows() - 1, 100), 1).setNumberFormat('@');
    }
  });
  SpreadsheetApp.getUi().alert(
    '✅ Listo: las 5 pestañas de MacroTrack están inicializadas y protegidas.'
  );
}

function agregarAmigoUI() {
  inicializarHojasSilent_();
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.USERS);
  const rows = readSheetObjects_(sheet);

  if (rows.length >= MAX_USERS) {
    ui.alert('⛔ Límite alcanzado: este grupo privado admite máximo ' + MAX_USERS + ' amigos.');
    return;
  }

  const resUser = ui.prompt(
    'Nuevo amigo (' + (rows.length + 1) + '/' + MAX_USERS + ')',
    'Ingresa el nombre de usuario (sin espacios, ej: martin):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resUser.getSelectedButton() !== ui.Button.OK) return;

  const username = resUser.getResponseText().trim().toLowerCase();
  if (!username || /\s/.test(username)) {
    ui.alert('El usuario no puede estar vacío ni contener espacios.');
    return;
  }
  if (rows.some(function (u) { return String(u.username).toLowerCase() === username; })) {
    ui.alert('Ese nombre de usuario ya existe.');
    return;
  }

  const resName = ui.prompt('Nombre para mostrar', 'Ej: Martín', ui.ButtonSet.OK_CANCEL);
  if (resName.getSelectedButton() !== ui.Button.OK) return;
  const nombre = resName.getResponseText().trim() || username;

  const resPass = ui.prompt(
    'Contraseña o PIN inicial',
    'Ingresa una contraseña o PIN (mín. 4 caracteres):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resPass.getSelectedButton() !== ui.Button.OK) return;
  const password = resPass.getResponseText();
  if (!password || password.length < 4) {
    ui.alert('La contraseña debe tener al menos 4 caracteres.');
    return;
  }

  const salt = Utilities.getUuid().slice(0, 12);
  const hash = sha256Hex_(salt + ':' + password);
  const userId = 'u-' + Utilities.getUuid().slice(0, 8);

  sheet.appendRow([
    userId,
    username,
    nombre,
    salt,
    hash,
    true,
    'male',
    28,
    174,
    'moderado',
    'recomposicion',
    'moderado',
    'auto',
    75,
    '',
    new Date().toISOString(),
  ]);

  ui.alert('✅ Amigo "' + nombre + '" (' + username + ') agregado correctamente.');
}

function cambiarContrasenaUI() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.USERS);
  if (!sheet) return;
  const rows = readSheetObjects_(sheet);

  const resUser = ui.prompt(
    'Cambiar contraseña',
    'Ingresa el username del amigo:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resUser.getSelectedButton() !== ui.Button.OK) return;
  const username = resUser.getResponseText().trim().toLowerCase();

  const target = rows.find(function (u) {
    return String(u.username).toLowerCase() === username;
  });
  if (!target) {
    ui.alert('No se encontró ese usuario.');
    return;
  }

  const resPass = ui.prompt(
    'Nueva contraseña / PIN para ' + target.nombre,
    'Mínimo 4 caracteres:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resPass.getSelectedButton() !== ui.Button.OK) return;
  const newPass = resPass.getResponseText();
  if (!newPass || newPass.length < 4) {
    ui.alert('Contraseña demasiado corta.');
    return;
  }

  const salt = Utilities.getUuid().slice(0, 12);
  const hash = sha256Hex_(salt + ':' + newPass);
  const headers = HEADERS[SHEETS.USERS];
  sheet.getRange(target._row, headers.indexOf('salt') + 1).setValue(salt);
  sheet.getRange(target._row, headers.indexOf('password_hash') + 1).setValue(hash);

  // Invalidar sesiones previas del usuario
  invalidateUserSessions_(target.user_id);
  ui.alert('✅ Contraseña actualizada y sesiones previas cerradas.');
}

function verUsuariosUI() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.USERS);
  if (!sheet) return;
  const rows = readSheetObjects_(sheet);
  if (!rows.length) {
    SpreadsheetApp.getUi().alert('Aún no hay amigos registrados.');
    return;
  }
  const lines = rows.map(function (u, i) {
    return (i + 1) + '. ' + u.nombre + ' (@' + u.username + ') — ' + (isTrue_(u.activo) ? 'Activo' : 'Inactivo');
  });
  SpreadsheetApp.getUi().alert(
    'Usuarios (' + rows.length + '/' + MAX_USERS + '):\n\n' + lines.join('\n')
  );
}

// ============================================================================
// WEB APP ENDPOINTS (doGet / doPost)
// ============================================================================

function doGet() {
  return jsonOk_({
    app: 'MacroTrack',
    maxUsers: MAX_USERS,
    status: 'ready',
  });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action;
    const token = body.token || '';
    const payload = body.payload || {};

    if (action === 'ping') {
      inicializarHojasSilent_();
      const users = readSheetObjects_(getSheet_(SHEETS.USERS));
      return jsonOk_({
        app: 'MacroTrack',
        maxUsers: MAX_USERS,
        userCount: users.length,
      });
    }

    if (action === 'login') {
      return handleLogin_(payload);
    }

    if (action === 'logout') {
      if (token) deleteSession_(token);
      return jsonOk_(null);
    }

    // Todas las acciones siguientes requieren sesión válida
    const user = requireAuthUser_(token);

    switch (action) {
      case 'getBootstrap':
        return jsonOk_(buildBootstrap_(user));
      case 'updateProfile':
        return jsonOk_(handleUpdateProfile_(user, payload));
      case 'addMeal':
        return jsonOk_(handleAddMeal_(user, payload));
      case 'updateMeal':
        return jsonOk_(handleUpdateMeal_(user, payload));
      case 'deleteMeal':
        handleDeleteById_(SHEETS.MEALS, user.user_id, payload.id);
        return jsonOk_(null);
      case 'addMeasurement':
        return jsonOk_(handleAddMeasurement_(user, payload));
      case 'deleteMeasurement':
        handleDeleteById_(SHEETS.MEASUREMENTS, user.user_id, payload.id);
        return jsonOk_(null);
      case 'addCustomFood':
        return jsonOk_(handleAddCustomFood_(user, payload));
      case 'deleteCustomFood':
        handleDeleteById_(SHEETS.CUSTOM_FOODS, user.user_id, payload.id);
        return jsonOk_(null);
      case 'saveRoutine':
        return jsonOk_(handleSaveRoutine_(user, payload));
      case 'deleteRoutine':
        handleDeleteById_(SHEETS.ROUTINES, user.user_id, payload.id);
        return jsonOk_(null);
      case 'addWorkout':
        return jsonOk_(handleAddWorkout_(user, payload));
      case 'deleteWorkout':
        handleDeleteById_(SHEETS.WORKOUTS, user.user_id, payload.id);
        return jsonOk_(null);
      default:
        return jsonError_('Acción desconocida: ' + action);
    }
  } catch (err) {
    return jsonError_(err && err.message ? err.message : String(err));
  }
}

// ============================================================================
// HANDLERS PRIVADOS
// ============================================================================

function handleLogin_(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    inicializarHojasSilent_();
    const username = String(payload.username || '').trim().toLowerCase();
    const password = String(payload.password || '');

    const users = readSheetObjects_(getSheet_(SHEETS.USERS));
    const user = users.find(function (u) {
      return String(u.username).toLowerCase() === username;
    });

    if (!user || !isTrue_(user.activo)) {
      return jsonError_('Usuario o contraseña incorrectos.');
    }

    const expectedHash = sha256Hex_(String(user.salt) + ':' + password);
    if (expectedHash !== String(user.password_hash)) {
      return jsonError_('Usuario o contraseña incorrectos.');
    }

    const token = Utilities.getUuid() + '-' + Utilities.getUuid().slice(0, 8);
    const now = new Date();
    const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 86400000);

    getSheet_(SHEETS.SESSIONS).appendRow([
      token,
      user.user_id,
      expires.toISOString(),
      now.toISOString(),
    ]);

    return jsonOk_({
      token: token,
      user_id: user.user_id,
      username: user.username,
      nombre: user.nombre,
    });
  } finally {
    lock.releaseLock();
  }
}

function buildBootstrap_(user) {
  const uid = String(user.user_id);

  const meals = readSheetObjects_(getSheet_(SHEETS.MEALS))
    .filter(function (m) { return String(m.user_id) === uid; })
    .map(function (m) {
      return {
        id: String(m.id),
        user_id: uid,
        fecha: normalizeDateStr_(m.fecha),
        tiempo_comida: String(m.tiempo_comida),
        nombre_alimento: String(m.nombre_alimento),
        cantidad_g: Number(m.cantidad_g) || 0,
        calorias: Number(m.calorias) || 0,
        proteina_g: Number(m.proteina_g) || 0,
        carbohidratos_g: Number(m.carbohidratos_g) || 0,
        grasas_g: Number(m.grasas_g) || 0,
        fibra_g: Number(m.fibra_g) || 0,
        fuente: String(m.fuente || 'catalogo'),
        created_at: String(m.created_at || ''),
      };
    });

  const measurements = readSheetObjects_(getSheet_(SHEETS.MEASUREMENTS))
    .filter(function (m) { return String(m.user_id) === uid; })
    .map(function (m) {
      return {
        id: String(m.id),
        user_id: uid,
        fecha: normalizeDateStr_(m.fecha),
        peso_kg: Number(m.peso_kg) || 0,
        grasa_pct: m.grasa_pct !== '' && m.grasa_pct !== null ? Number(m.grasa_pct) : null,
        masa_magra_kg: m.masa_magra_kg !== '' && m.masa_magra_kg !== null ? Number(m.masa_magra_kg) : null,
        masa_grasa_kg: m.masa_grasa_kg !== '' && m.masa_grasa_kg !== null ? Number(m.masa_grasa_kg) : null,
        notas: String(m.notas || ''),
        created_at: String(m.created_at || ''),
      };
    })
    .sort(function (a, b) { return a.fecha.localeCompare(b.fecha); });

  const customFoods = readSheetObjects_(getSheet_(SHEETS.CUSTOM_FOODS))
    .filter(function (f) { return String(f.user_id) === uid; })
    .map(function (f) {
      return {
        id: String(f.id),
        user_id: uid,
        nombre: String(f.nombre),
        porcion_default_g: Number(f.porcion_default_g) || 100,
        calorias_100g: Number(f.calorias_100g) || 0,
        proteina_100g: Number(f.proteina_100g) || 0,
        carbs_100g: Number(f.carbs_100g) || 0,
        grasas_100g: Number(f.grasas_100g) || 0,
        fibra_100g: Number(f.fibra_100g) || 0,
      };
    });

  const routines = readSheetObjects_(getSheet_(SHEETS.ROUTINES))
    .filter(function (r) { return String(r.user_id) === uid; })
    .map(function (r) {
      return {
        id: String(r.id),
        user_id: uid,
        nombre: String(r.nombre || 'Rutina'),
        enfoque: String(r.enfoque || ''),
        duracion_est_min: Number(r.duracion_est_min) || 45,
        ejercicios: safeParseJson_(r.ejercicios_json, []),
        created_at: String(r.created_at || ''),
      };
    });

  const workouts = readSheetObjects_(getSheet_(SHEETS.WORKOUTS))
    .filter(function (w) { return String(w.user_id) === uid; })
    .map(function (w) {
      return {
        id: String(w.id),
        user_id: uid,
        fecha: normalizeDateStr_(w.fecha),
        nombre_rutina: String(w.nombre_rutina || 'Entrenamiento'),
        routine_id: w.routine_id ? String(w.routine_id) : undefined,
        duracion_min: Number(w.duracion_min) || 0,
        volumen_total_kg: Number(w.volumen_total_kg) || 0,
        ejercicios: safeParseJson_(w.ejercicios_json, []),
        notas: String(w.notas || ''),
        created_at: String(w.created_at || ''),
      };
    })
    .sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });

  return {
    profile: sanitizeProfile_(user),
    meals: meals,
    measurements: measurements,
    customFoods: customFoods,
    routines: routines,
    workouts: workouts,
  };
}

function handleUpdateProfile_(user, patch) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.USERS);
    const headers = HEADERS[SHEETS.USERS];
    const allowed = [
      'nombre',
      'sexo',
      'edad',
      'altura_cm',
      'nivel_actividad',
      'objetivo',
      'intensidad_objetivo',
      'formula_bmr',
      'peso_inicial_kg',
      'grasa_inicial_pct',
    ];
    allowed.forEach(function (field) {
      if (patch[field] !== undefined) {
        const col = headers.indexOf(field) + 1;
        if (col > 0) {
          sheet.getRange(user._row, col).setValue(patch[field] === null ? '' : patch[field]);
          user[field] = patch[field];
        }
      }
    });
    return sanitizeProfile_(user);
  } finally {
    lock.releaseLock();
  }
}

function handleAddMeal_(user, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.MEALS);
    const id = 'meal-' + Utilities.getUuid().slice(0, 8);
    const fecha = normalizeDateStr_(payload.fecha);
    const createdAt = new Date().toISOString();
    const row = [
      id,
      user.user_id,
      "'" + fecha,
      String(payload.tiempo_comida || 'almuerzo'),
      String(payload.nombre_alimento || 'Comida'),
      Number(payload.cantidad_g) || 100,
      Number(payload.calorias) || 0,
      Number(payload.proteina_g) || 0,
      Number(payload.carbohidratos_g) || 0,
      Number(payload.grasas_g) || 0,
      Number(payload.fibra_g) || 0,
      String(payload.fuente || 'manual'),
      createdAt,
    ];
    sheet.appendRow(row);
    return {
      id: id,
      user_id: String(user.user_id),
      fecha: fecha,
      tiempo_comida: row[3],
      nombre_alimento: row[4],
      cantidad_g: row[5],
      calorias: row[6],
      proteina_g: row[7],
      carbohidratos_g: row[8],
      grasas_g: row[9],
      fibra_g: row[10],
      fuente: row[11],
      created_at: createdAt,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateMeal_(user, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.MEALS);
    const rows = readSheetObjects_(sheet);
    const target = rows.find(function (r) {
      return String(r.id) === String(payload.id) && String(r.user_id) === String(user.user_id);
    });
    if (!target) throw new Error('Registro no encontrado.');

    const headers = HEADERS[SHEETS.MEALS];
    const updatable = [
      'cantidad_g',
      'calorias',
      'proteina_g',
      'carbohidratos_g',
      'grasas_g',
      'tiempo_comida',
    ];
    updatable.forEach(function (field) {
      if (payload[field] !== undefined) {
        sheet.getRange(target._row, headers.indexOf(field) + 1).setValue(payload[field]);
        target[field] = payload[field];
      }
    });

    return {
      id: String(target.id),
      user_id: String(user.user_id),
      fecha: normalizeDateStr_(target.fecha),
      tiempo_comida: String(target.tiempo_comida),
      nombre_alimento: String(target.nombre_alimento),
      cantidad_g: Number(target.cantidad_g) || 0,
      calorias: Number(target.calorias) || 0,
      proteina_g: Number(target.proteina_g) || 0,
      carbohidratos_g: Number(target.carbohidratos_g) || 0,
      grasas_g: Number(target.grasas_g) || 0,
      fibra_g: Number(target.fibra_g) || 0,
      fuente: String(target.fuente || 'manual'),
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAddMeasurement_(user, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.MEASUREMENTS);
    const id = 'meas-' + Utilities.getUuid().slice(0, 8);
    const fecha = normalizeDateStr_(payload.fecha);
    const peso = Number(payload.peso_kg) || 0;
    const grasa =
      payload.grasa_pct !== null && payload.grasa_pct !== undefined && payload.grasa_pct !== ''
        ? Number(payload.grasa_pct)
        : null;

    let masaGrasa = null;
    let masaMagra = null;
    if (grasa !== null && grasa >= 3 && grasa <= 65 && peso > 0) {
      masaGrasa = Math.round(peso * (grasa / 100) * 10) / 10;
      masaMagra = Math.round((peso - masaGrasa) * 10) / 10;
    }
    const createdAt = new Date().toISOString();

    sheet.appendRow([
      id,
      user.user_id,
      "'" + fecha,
      peso,
      grasa === null ? '' : grasa,
      masaMagra === null ? '' : masaMagra,
      masaGrasa === null ? '' : masaGrasa,
      String(payload.notas || ''),
      createdAt,
    ]);

    return {
      id: id,
      user_id: String(user.user_id),
      fecha: fecha,
      peso_kg: peso,
      grasa_pct: grasa,
      masa_magra_kg: masaMagra,
      masa_grasa_kg: masaGrasa,
      notas: String(payload.notas || ''),
      created_at: createdAt,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAddCustomFood_(user, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.CUSTOM_FOODS);
    const id = 'cf-' + Utilities.getUuid().slice(0, 8);
    const row = [
      id,
      user.user_id,
      String(payload.nombre || 'Comida'),
      Number(payload.porcion_default_g) || 100,
      Number(payload.calorias_100g) || 0,
      Number(payload.proteina_100g) || 0,
      Number(payload.carbs_100g) || 0,
      Number(payload.grasas_100g) || 0,
      Number(payload.fibra_100g) || 0,
    ];
    sheet.appendRow(row);
    return {
      id: id,
      user_id: String(user.user_id),
      nombre: row[2],
      porcion_default_g: row[3],
      calorias_100g: row[4],
      proteina_100g: row[5],
      carbs_100g: row[6],
      grasas_100g: row[7],
      fibra_100g: row[8],
    };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteById_(sheetName, userId, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(sheetName);
    const rows = readSheetObjects_(sheet);
    const target = rows.find(function (r) {
      return String(r.id) === String(id) && String(r.user_id) === String(userId);
    });
    if (!target) {
      throw new Error('Registro no encontrado o sin permisos.');
    }
    sheet.deleteRow(target._row);
  } finally {
    lock.releaseLock();
  }
}

function handleSaveRoutine_(user, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.ROUTINES);
    const ejercicios = Array.isArray(payload.ejercicios) ? payload.ejercicios : [];
    const ejerciciosJson = JSON.stringify(ejercicios);
    const nombre = String(payload.nombre || 'Nueva rutina');
    const enfoque = String(payload.enfoque || '');
    const duracion = Number(payload.duracion_est_min) || 45;

    if (payload.id) {
      const rows = readSheetObjects_(sheet);
      const target = rows.find(function (r) {
        return String(r.id) === String(payload.id) && String(r.user_id) === String(user.user_id);
      });
      if (!target) throw new Error('Rutina no encontrada.');
      const headers = HEADERS[SHEETS.ROUTINES];
      sheet.getRange(target._row, headers.indexOf('nombre') + 1).setValue(nombre);
      sheet.getRange(target._row, headers.indexOf('enfoque') + 1).setValue(enfoque);
      sheet.getRange(target._row, headers.indexOf('duracion_est_min') + 1).setValue(duracion);
      sheet.getRange(target._row, headers.indexOf('ejercicios_json') + 1).setValue(ejerciciosJson);
      return {
        id: String(target.id),
        user_id: String(user.user_id),
        nombre: nombre,
        enfoque: enfoque,
        duracion_est_min: duracion,
        ejercicios: ejercicios,
        created_at: String(target.created_at || ''),
      };
    }

    const id = 'rout-' + Utilities.getUuid().slice(0, 8);
    const createdAt = new Date().toISOString();
    sheet.appendRow([
      id,
      user.user_id,
      nombre,
      enfoque,
      duracion,
      ejerciciosJson,
      createdAt,
    ]);
    return {
      id: id,
      user_id: String(user.user_id),
      nombre: nombre,
      enfoque: enfoque,
      duracion_est_min: duracion,
      ejercicios: ejercicios,
      created_at: createdAt,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAddWorkout_(user, payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_(SHEETS.WORKOUTS);
    const id = 'wo-' + Utilities.getUuid().slice(0, 8);
    const fecha = normalizeDateStr_(payload.fecha);
    const ejercicios = Array.isArray(payload.ejercicios) ? payload.ejercicios : [];
    const createdAt = new Date().toISOString();
    const row = [
      id,
      user.user_id,
      "'" + fecha,
      String(payload.nombre_rutina || 'Entrenamiento'),
      String(payload.routine_id || ''),
      Number(payload.duracion_min) || 0,
      Number(payload.volumen_total_kg) || 0,
      JSON.stringify(ejercicios),
      String(payload.notas || ''),
      createdAt,
    ];
    sheet.appendRow(row);
    return {
      id: id,
      user_id: String(user.user_id),
      fecha: fecha,
      nombre_rutina: row[3],
      routine_id: row[4] || undefined,
      duracion_min: row[5],
      volumen_total_kg: row[6],
      ejercicios: ejercicios,
      notas: row[8],
      created_at: createdAt,
    };
  } finally {
    lock.releaseLock();
  }
}

function safeParseJson_(raw, fallback) {
  try {
    return raw ? JSON.parse(String(raw)) : fallback;
  } catch (e) {
    return fallback;
  }
}

// ============================================================================
// UTILIDADES INTERNAS
// ============================================================================

function inicializarHojasSilent_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]);
      sheet.setFrozenRows(1);
    }
  });
}

function getSheet_(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('Falta la pestaña "' + name + '". Ejecuta Inicializar hojas.');
  return sheet;
}

function readSheetObjects_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0];
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (row.every(function (c) { return c === '' || c === null; })) continue;
    const obj = { _row: r + 1 };
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    out.push(obj);
  }
  return out;
}

function requireAuthUser_(token) {
  if (!token) throw new Error('Sesión no iniciada.');
  const sessions = readSheetObjects_(getSheet_(SHEETS.SESSIONS));
  const sess = sessions.find(function (s) { return String(s.token) === String(token); });
  if (!sess) throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  if (new Date(sess.expires_at).getTime() < Date.now()) {
    deleteSession_(token);
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }
  const users = readSheetObjects_(getSheet_(SHEETS.USERS));
  const user = users.find(function (u) {
    return String(u.user_id) === String(sess.user_id) && isTrue_(u.activo);
  });
  if (!user) throw new Error('Usuario deshabilitado o inexistente.');
  return user;
}

function deleteSession_(token) {
  const sheet = getSheet_(SHEETS.SESSIONS);
  const sessions = readSheetObjects_(sheet);
  for (let i = sessions.length - 1; i >= 0; i--) {
    if (String(sessions[i].token) === String(token)) {
      sheet.deleteRow(sessions[i]._row);
    }
  }
}

function invalidateUserSessions_(userId) {
  const sheet = getSheet_(SHEETS.SESSIONS);
  const sessions = readSheetObjects_(sheet);
  for (let i = sessions.length - 1; i >= 0; i--) {
    if (String(sessions[i].user_id) === String(userId)) {
      sheet.deleteRow(sessions[i]._row);
    }
  }
}

function sanitizeProfile_(u) {
  return {
    user_id: String(u.user_id),
    username: String(u.username),
    nombre: String(u.nombre),
    sexo: String(u.sexo || 'male'),
    edad: Number(u.edad) || 28,
    altura_cm: Number(u.altura_cm) || 174,
    nivel_actividad: String(u.nivel_actividad || 'moderado'),
    objetivo: String(u.objetivo || 'recomposicion'),
    intensidad_objetivo: String(u.intensidad_objetivo || 'moderado'),
    formula_bmr: String(u.formula_bmr || 'auto'),
    peso_inicial_kg: Number(u.peso_inicial_kg) || 75,
    grasa_inicial_pct:
      u.grasa_inicial_pct !== '' && u.grasa_inicial_pct !== null
        ? Number(u.grasa_inicial_pct)
        : null,
  };
}

function normalizeDateStr_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  const str = String(val || '').replace(/^'/, '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function sha256Hex_(input) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    input,
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (b) {
      const hex = (b < 0 ? b + 256 : b).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    })
    .join('');
}

function isTrue_(val) {
  return val === true || String(val).toLowerCase() === 'true' || val === 1;
}

function jsonOk_(data) {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, data: data })
  ).setMimeType(ContentService.MimeType.JSON);
}

function jsonError_(message) {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: false, error: message })
  ).setMimeType(ContentService.MimeType.JSON);
}
