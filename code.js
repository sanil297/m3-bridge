"use strict";
// v3.41 – fix createRefTokens: semantic roles (success/warning) use HCT; core M3 roles style-sourced only
console.log("[M3-Flutter] v4.0 - 547 comp tokens | Flutter syntax writer added");
// ── v3.5 – correct state tokens light/dark + 17 roles + 49 sys/color ──────────────────────────────────────────────
console.log("[M3-Flutter] v4.0 loaded OK");
/* eslint-disable @figma/figma-plugins/ban-deprecated-sync-methods */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable no-empty */
figma.showUI(__html__, { width: 560, height: 860, title: "M3 → Flutter Tokens" });
const TONES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 87, 90, 92, 94, 95, 96, 98, 99, 100];
function linearize(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function delinearize(c) {
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}
function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
    return ("#" +
        [r, g, b]
            .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
            .join(""));
}
function rgbToXyz(r, g, b) {
    const rl = linearize(r / 255);
    const gl = linearize(g / 255);
    const bl = linearize(b / 255);
    return [
        0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl,
        0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl,
        0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl,
    ];
}
function xyzToLab(x, y, z) {
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * f(y) - 16, 500 * (f(x / 0.9505) - f(y)), 200 * (f(y) - f(z / 1.089))];
}
function labToLch(l, a, b) {
    return [l, Math.sqrt(a * a + b * b), (Math.atan2(b, a) * 180) / Math.PI];
}
function lchToLab(l, c, h) {
    const rad = (h * Math.PI) / 180;
    return [l, c * Math.cos(rad), c * Math.sin(rad)];
}
function labToXyz(l, a, b) {
    const fy = (l + 16) / 116;
    const fx = a / 500 + fy;
    const fz = fy - b / 200;
    const cube = (t) => t * t * t;
    return [
        (cube(fx) > 0.008856 ? cube(fx) : (fx - 16 / 116) / 7.787) * 0.9505,
        cube(fy) > 0.008856 ? cube(fy) : (fy - 16 / 116) / 7.787,
        (cube(fz) > 0.008856 ? cube(fz) : (fz - 16 / 116) / 7.787) * 1.089,
    ];
}
function xyzToRgb(x, y, z) {
    const r = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
    const g = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
    const b = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
    return [delinearize(r) * 255, delinearize(g) * 255, delinearize(b) * 255];
}
function generateTonalPalette(hex) {
    const [r, g, b] = hexToRgb(hex);
    const xyz = rgbToXyz(r, g, b);
    const lab = xyzToLab(xyz[0], xyz[1], xyz[2]);
    const [, chroma, hue] = labToLch(lab[0], lab[1], lab[2]);
    const result = {};
    for (const tone of TONES) {
        const sat = tone < 5 || tone > 95 ? chroma * 0.05 : chroma;
        const toneLab = lchToLab(tone, sat, hue);
        const toneXyz = labToXyz(toneLab[0], toneLab[1], toneLab[2]);
        const toneRgb = xyzToRgb(toneXyz[0], toneXyz[1], toneXyz[2]);
        result[tone] = rgbToHex(toneRgb[0], toneRgb[1], toneRgb[2]);
    }
    result[0] = "#000000";
    result[100] = "#ffffff";
    return result;
}
function hexToRgbColor(hex, alpha = 1) {
    const [r, g, b] = hexToRgb(hex);
    return { r: r / 255, g: g / 255, b: b / 255, a: alpha };
}
function clonePaint(paint, variable) {
    var _a;
    const cloned = Object.assign(Object.assign({}, paint), { color: Object.assign({}, paint.color), opacity: (_a = paint.opacity) !== null && _a !== void 0 ? _a : 1 });
    return figma.variables.setBoundVariableForPaint(cloned, "color", variable);
}
/**
 * clonePaintWithOpacity
 * ----------------------
 * Binds BOTH fill color AND fill opacity to variables on a single paint.
 * Used for state layer nodes -- color bound to sys/color/*, opacity bound to ref/opacity/*.
 * This gives a fully live state layer: color updates with theme, opacity updates with token.
 *
 * Figma API: setBoundVariableForPaint supports both "color" and "opacity" fields on SOLID paints.
 */
function clonePaintWithOpacity(paint, colorVar, opacityVar, fallbackOpacity) {
    var _a;
    const safeOpacity = (fallbackOpacity !== undefined && fallbackOpacity !== null)
        ? fallbackOpacity
        : ((_a = paint.opacity) !== null && _a !== void 0 ? _a : 1);

    // Step 1: clone paint and bind color variable
    let cloned = Object.assign(Object.assign({}, paint), { color: Object.assign({}, paint.color) });
    cloned = figma.variables.setBoundVariableForPaint(cloned, "color", colorVar);

    // Step 2: set opacity AFTER color binding -- setBoundVariableForPaint may reset opacity to 1
    // Try variable binding first; always apply hardcoded fallback so the paint is never fully opaque
    if (opacityVar) {
        try {
            cloned = figma.variables.setBoundVariableForPaint(cloned, "opacity", opacityVar);
        } catch (_) {}
    }
    // Always enforce hardcoded opacity -- overrides any reset from setBoundVariableForPaint
    cloned = Object.assign(Object.assign({}, cloned), { opacity: safeOpacity });
    return cloned;
}
function getCollection(name) {
    var _a;
    return (_a = figma.variables.getLocalVariableCollections().find((c) => c.name === name)) !== null && _a !== void 0 ? _a : null;
}
function getOrCreateCollection(name) {
    var _a;
    return (_a = getCollection(name)) !== null && _a !== void 0 ? _a : figma.variables.createVariableCollection(name);
}
function ensureModes(collection, modeNames) {
    if (collection.modes.length === 0) {
        return [];
    }
    // Rename existing modes to match requested names -- never delete extras
    for (let i = 0; i < modeNames.length; i += 1) {
        if (!collection.modes[i]) {
            try { collection.addMode(modeNames[i]); } catch (_) {}
        }
        if (collection.modes[i] && collection.modes[i].name !== modeNames[i]) {
            try { collection.renameMode(collection.modes[i].modeId, modeNames[i]); } catch (_) {}
        }
    }
    return modeNames.map((_, i) => collection.modes[i] ? collection.modes[i].modeId : collection.modes[0].modeId);
}
// ── Variable cache ────────────────────────────────────────────────────────────
// getLocalVariables() is expensive -- calling it inside every loop iteration
// causes Figma to abort with a memory/runtime crash on large files (641+ tokens).
// We cache the result once per logical operation and expose invalidateVarCache()
// to force a refresh whenever variables are created or deleted.
var _varCache = null;
function getLocalVariables() {
    if (!_varCache) _varCache = figma.variables.getLocalVariables();
    return _varCache;
}
function invalidateVarCache() {
    _varCache = null;
}
function findVariable(name, collection) {
    var _a;
    return (_a = getLocalVariables().find(function(v) {
        return v.name === name && (!collection || v.variableCollectionId === collection.id);
    })) !== null && _a !== void 0 ? _a : null;
}
function getOrCreateVariable(name, collection, type) {
    var existing = findVariable(name, collection);
    if (existing) return existing;
    var created = figma.variables.createVariable(name, collection, type);
    // Add to cache immediately so subsequent findVariable calls in the same
    // batch see the new variable without a full API round-trip.
    if (_varCache) _varCache.push(created);
    return created;
}
function setCodeSyntax(variable, webSyntax, description, flutterSyntax) {
    try {
        if (webSyntax)
            variable.setVariableCodeSyntax("WEB", webSyntax);
    }
    catch (_a) { }
    try {
        if (flutterSyntax)
            variable.setVariableCodeSyntax("FLUTTER", flutterSyntax);
    }
    catch (_b) { }
    try {
        if (description)
            variable.description = description;
    }
    catch (_c) { }
}
function aliasOf(variable) {
    return figma.variables.createVariableAlias(variable);
}
function post(type, data = {}) {
    figma.ui.postMessage(Object.assign({ type }, data));
}
function inferNeutralVariantPalette(neutralHex) {
    const pal = generateTonalPalette(neutralHex);
    const shifted = {};
    for (const tone of Object.keys(pal)) {
        const [r, g, b] = hexToRgb(pal[tone]);
        shifted[tone] = rgbToHex(r * 0.96, g * 0.96, Math.min(255, b * 1.02));
    }
    shifted[0] = "#000000";
    shifted[100] = "#ffffff";
    return shifted;
}
function createRefTokens(refCol, modeId, palettes) {
    // M3 core roles: sourced from existing Figma color styles (exact designer hex, no HCT)
    const styleSourcedRoles = ["primary", "secondary", "tertiary", "neutral", "neutral-variant", "error"];
    // Semantic roles: no existing styles -- always use HCT from input hex
    const hctRoles = ["success", "warning", "positive", "negative"];

    // Build styleHexMap: "role/tone" → {r,g,b} from existing paint styles (core roles only)
    const styleHexMap = new Map();
    for (const style of figma.getLocalPaintStyles()) {
        const sn = style.name;
        let role = null, tone = null;
        // Format 1: .../ref/<role>/<roleTone>  e.g. "ref/primary/primary40"
        const m1 = sn.match(/ref\/([^/]+)\/[^/]*?(\d+)$/i);
        if (m1) { role = m1[1].toLowerCase().replace(/\s+/g, "-"); tone = m1[2]; }
        // Format 2: <role>/<roleTone>  e.g. "primary/primary40"
        if (!role) {
            const m2 = sn.match(/^([^/]+)\/[^/]*?(\d+)$/i);
            if (m2) { role = m2[1].toLowerCase().replace(/\s+/g, "-"); tone = m2[2]; }
        }
        // Format 3: flat e.g. "primary40", "neutralVariant40"
        if (!role) {
            const m3 = sn.match(/^(primary|secondary|tertiary|neutral(?:variant|-variant)?|error)(\d+)$/i);
            if (m3) { role = m3[1].toLowerCase().replace("neutralvariant", "neutral-variant"); tone = m3[2]; }
        }
        if (!role || !tone || !styleSourcedRoles.includes(role)) continue;
        const paint = style.paints.find(p => p.type === "SOLID");
        if (paint) styleHexMap.set(`${role}/${tone}`, { r: paint.color.r, g: paint.color.g, b: paint.color.b });
    }

    // Determine if any style-sourced colors were found at all.
    // If the file has no ref color styles (fresh file, no M3 kit styles),
    // fall back to HCT for all roles so sys/color/* variables get real values.
    const hasStyleSource = styleHexMap.size > 0;

    let count = 0;
    for (const role of Object.keys(palettes)) {
        const palette = palettes[role];
        for (const tone of Object.keys(palette)) {
            const key = `${role}/${tone}`;
            let variable = findVariable(`ref/palette/${key}`, refCol);
            if (!variable) {
                variable = figma.variables.createVariable(`ref/palette/${key}`, refCol, "COLOR");
                if (_varCache) _varCache.push(variable);
            }

            if (styleSourcedRoles.includes(role) && hasStyleSource) {
                // Prefer exact designer hex from existing styles when available
                const color = styleHexMap.get(key);
                if (color) {
                    variable.setValueForMode(modeId, { r: color.r, g: color.g, b: color.b, a: 1 });
                } else {
                    // Style exists for this role but not this specific tone -- use HCT
                    variable.setValueForMode(modeId, hexToRgbColor(palette[tone]));
                }
            } else {
                // No styles in file OR semantic/custom role -- always use HCT palette
                variable.setValueForMode(modeId, hexToRgbColor(palette[tone]));
            }
            count += 1;
        }
    }
    return count;
}

/**
 * linkRefToM3
 * -----------
 * Generates a fresh ref palette from the user's brand hex inputs, then walks
 * every variable in the existing M3 collection and re-aliases it to the
 * correct ref/palette/* step using the hardcoded M3 spec mapping table.
 *
 * Colors in Figma don't change -- only the link behind each value changes.
 * After this runs, changing the brand hex and re-running will rebrand the
 * entire file automatically through the alias chain.
 */
async function linkRefToM3(customColors) {
    invalidateVarCache(); // fresh snapshot before linking

    // ── Pre-load known M3 icon fonts ─────────────────────────────────────────
    // setValueForMode on a variable bound to a TEXT node fill triggers an
    // immediate re-render -- Figma demands the font is loaded at that point.
    // We only need to load the known offenders (icon/symbol fonts). Standard
    // body fonts like Roboto never cause this error. Scanning all text nodes
    // across every page is unnecessarily slow on large files.
    await Promise.all([
        "Noto Sans Symbols2",
        "Noto Sans Symbols 2",
        "Material Symbols Outlined",
        "Material Symbols Rounded",
        "Material Symbols Sharp",
        "Material Icons",
        "Material Icons Outlined",
        "Material Icons Round",
        "Material Icons Sharp",
        "Material Icons Two Tone",
    ].map(function(family) {
        return figma.loadFontAsync({ family: family, style: "Regular" }).catch(function() {});
    }));

    // ── Step 1: build ref palette ─────────────────────────────────────────────
    // Standard M3 roles (primary/secondary/tertiary/neutral/neutral-variant/error):
    //   → read exact hex values from existing color styles in the file
    //   → preserves the precise colors already designed, no HCT recomputation
    // Custom color roles (user-added):
    //   → compute full tonal palette via HCT from the input hex
    const refCol = getOrCreateCollection("Ref Tokens");
    const [refModeId] = ensureModes(refCol, ["Value"]);
    let refCount = 0;

    // Standard M3 roles -- always sourced from existing styles
    // Core M3 roles sourced from existing styles; semantic roles use HCT
    const standardRoles = ["primary", "secondary", "tertiary", "neutral", "neutral-variant", "error"];

    // Read existing ref color styles → styleRefMap: "role/tone" → { color, styleId }
    // Handles all known M3 kit naming formats:
    //   "ref/primary/primary40"       (standard)
    //   "ref/Primary/Primary40"       (capitalised)
    //   "M3/ref/primary/primary40"    (prefixed)
    //   "primary/primary40"           (short)
    //   "primary40"                   (flat -- matches role from tone name prefix)
    const styleRefMap = new Map();
    for (const style of figma.getLocalPaintStyles()) {
        const sn = style.name;
        let role = null, tone = null;

        // Format 1: .../ref/<role>/<roleTone>  e.g. "ref/primary/primary40"
        const m1 = sn.match(/ref\/([^/]+)\/[^/]*?(\d+)$/i);
        if (m1) {
            role = m1[1].toLowerCase().replace(/\s+/g, "-");
            tone = m1[2];
        }

        // Format 2: <role>/<roleTone>  e.g. "primary/primary40" or "neutral-variant/neutralVariant40"
        if (!role) {
            const m2 = sn.match(/^([^/]+)\/[^/]*?(\d+)$/i);
            if (m2) {
                role = m2[1].toLowerCase().replace(/\s+/g, "-");
                tone = m2[2];
            }
        }

        // Format 3: flat "<roleName><tone>"  e.g. "primary40", "neutralVariant40"
        if (!role) {
            const m3 = sn.match(/^(primary|secondary|tertiary|neutral(?:variant|-variant)?|error)(\d+)$/i);
            if (m3) {
                role = m3[1].toLowerCase().replace("neutralvariant", "neutral-variant");
                tone = m3[2];
            }
        }

        if (!role || !tone) continue;
        if (!standardRoles.includes(role)) continue;
        const paint = style.paints.find(p => p.type === "SOLID");
        if (paint) styleRefMap.set(`${role}/${tone}`, { color: paint.color, styleId: style.id });
    }

    // Create ref variables ONLY for tones that exist as styles -- no HCT fallback for standard roles
    // This guarantees ref variables exactly match the designer's palette, no computed approximations
    const styleIdToRefVar = new Map();
    for (const [key, { color, styleId }] of styleRefMap) {
        let variable = findVariable(`ref/palette/${key}`, refCol);
        if (!variable) {
            variable = figma.variables.createVariable(`ref/palette/${key}`, refCol, "COLOR");
        }
        // Always overwrite -- force exact style hex
        const modeId = refCol.modes[0].modeId;
        variable.setValueForMode(modeId, { r: color.r, g: color.g, b: color.b, a: 1 });
        styleIdToRefVar.set(styleId, variable);
        refCount += 1;
    }

    // Custom color roles -- compute via HCT (no existing styles for these)
    for (const cc of (customColors || [])) {
        if (!cc.name || !cc.hex) continue;
        const role = cc.name.toLowerCase().replace(/\s+/g, "-");
        if (standardRoles.includes(role)) continue; // never override standard roles
        const palette = generateTonalPalette(cc.hex);
        for (const [tone, hex] of Object.entries(palette)) {
            const variable = getOrCreateVariable(`ref/palette/${role}/${tone}`, refCol, "COLOR");
            variable.setValueForMode(refModeId, hexToRgbColor(hex));
            refCount += 1;
        }
    }

    // Fallback: if no styles found, warn and abort
    if (refCount === 0) {
        post("warn", { text: "⚠ No ref color styles found. Expected styles named like 'ref/primary/primary40'. Cannot proceed." });
        return { refCount: 0, linked: 0, rebound: 0, skipped: [], notFound: [] };
    }

    // ── Step 2: M3 spec mapping table ────────────────────────────────────────
    // [m3VariableName, lightRefStep, darkRefStep]
    // Variable names match the Figma M3 kit exactly (Schemes group).
    // State layers are handled separately below.
    const schemeMap = [
        // Primary
        ["Schemes/Primary",                    "primary/40",          "primary/80"],
        ["Schemes/On Primary",                 "primary/100",         "primary/20"],
        ["Schemes/Primary Container",          "primary/90",          "primary/30"],
        ["Schemes/On Primary Container",       "primary/10",          "primary/90"],
        ["Schemes/Inverse Primary",            "primary/80",          "primary/40"],
        ["Schemes/Primary Fixed",              "primary/90",          "primary/90"],
        ["Schemes/Primary Fixed Dim",          "primary/80",          "primary/80"],
        ["Schemes/On Primary Fixed",           "primary/10",          "primary/10"],
        ["Schemes/On Primary Fixed Variant",   "primary/30",          "primary/30"],
        // Secondary
        ["Schemes/Secondary",                  "secondary/40",        "secondary/80"],
        ["Schemes/On Secondary",               "secondary/100",       "secondary/20"],
        ["Schemes/Secondary Container",        "secondary/90",        "secondary/30"],
        ["Schemes/On Secondary Container",     "secondary/10",        "secondary/90"],
        ["Schemes/Secondary Fixed",            "secondary/90",        "secondary/90"],
        ["Schemes/Secondary Fixed Dim",        "secondary/80",        "secondary/80"],
        ["Schemes/On Secondary Fixed",         "secondary/10",        "secondary/10"],
        ["Schemes/On Secondary Fixed Variant", "secondary/30",        "secondary/30"],
        // Tertiary
        ["Schemes/Tertiary",                   "tertiary/40",         "tertiary/80"],
        ["Schemes/On Tertiary",                "tertiary/100",        "tertiary/20"],
        ["Schemes/Tertiary Container",         "tertiary/90",         "tertiary/30"],
        ["Schemes/On Tertiary Container",      "tertiary/10",         "tertiary/90"],
        ["Schemes/Tertiary Fixed",             "tertiary/90",         "tertiary/90"],
        ["Schemes/Tertiary Fixed Dim",         "tertiary/80",         "tertiary/80"],
        ["Schemes/On Tertiary Fixed",          "tertiary/10",         "tertiary/10"],
        ["Schemes/On Tertiary Fixed Variant",  "tertiary/30",         "tertiary/30"],
        // Error
        ["Schemes/Error",                      "error/40",            "error/80"],
        ["Schemes/On Error",                   "error/100",           "error/20"],
        ["Schemes/Error Container",            "error/90",            "error/30"],
        ["Schemes/On Error Container",         "error/10",            "error/90"],
        // Surface / Neutral
        ["Schemes/Background",                 "neutral/99",          "neutral/10"],
        ["Schemes/On Background",              "neutral/10",          "neutral/90"],
        ["Schemes/Surface",                    "neutral/98",          "neutral/10"],
        ["Schemes/Surface Dim",                "neutral/87",          "neutral/6"],
        ["Schemes/Surface Bright",             "neutral/98",          "neutral/24"],
        ["Schemes/Surface Container Lowest",   "neutral/100",         "neutral/4"],
        ["Schemes/Surface Container Low",      "neutral/96",          "neutral/10"],
        ["Schemes/Surface Container",          "neutral/94",          "neutral/12"],
        ["Schemes/Surface Container High",     "neutral/92",          "neutral/17"],
        ["Schemes/Surface Container Highest",  "neutral/90",          "neutral/22"],
        ["Schemes/On Surface",                 "neutral/10",          "neutral/90"],
        ["Schemes/Surface Variant",            "neutral-variant/90",  "neutral-variant/30"],
        ["Schemes/On Surface Variant",         "neutral-variant/30",  "neutral-variant/80"],
        ["Schemes/Outline",                    "neutral-variant/50",  "neutral-variant/60"],
        ["Schemes/Outline Variant",            "neutral-variant/80",  "neutral-variant/30"],
        ["Schemes/Inverse Surface",            "neutral/20",          "neutral/90"],
        ["Schemes/Inverse On Surface",         "neutral/95",          "neutral/20"],
        ["Schemes/Shadow",                     "neutral/0",           "neutral/0"],
        ["Schemes/Scrim",                      "neutral/0",           "neutral/0"],
        ["Schemes/Surface Tint",               "primary/40",          "primary/80"],
        // Also try without "Schemes/" prefix in case the kit uses flat names
    ];

    // State layers mapping -- [m3VarName, refStep, opacity]
    // Each role has 3 opacities: hover(8%), focus(10%), pressed(10%)
    const stateRoles = [
        ["Primary",                  "primary/40",         "primary/80"],
        ["On Primary",               "primary/100",        "primary/20"],
        ["Primary Container",        "primary/90",         "primary/30"],
        ["On Primary Container",     "primary/10",         "primary/90"],
        ["Secondary",                "secondary/40",       "secondary/80"],
        ["On Secondary",             "secondary/100",      "secondary/20"],
        ["Secondary Container",      "secondary/90",       "secondary/30"],
        ["On Secondary Container",   "secondary/10",       "secondary/90"],
        ["Tertiary",                 "tertiary/40",        "tertiary/80"],
        ["On Tertiary",              "tertiary/100",       "tertiary/20"],
        ["Tertiary Container",       "tertiary/90",        "tertiary/30"],
        ["On Tertiary Container",    "tertiary/10",        "tertiary/90"],
        ["Error",                    "error/40",           "error/80"],
        ["On Error",                 "error/100",          "error/20"],
        ["Error Container",          "error/90",           "error/30"],
        ["On Error Container",       "error/10",           "error/90"],
        ["On Surface",               "neutral/10",         "neutral/90"],
        ["On Surface Variant",       "neutral-variant/30", "neutral-variant/80"],
        ["Inverse Surface",          "neutral/20",         "neutral/90"],
        ["Primary Fixed",            "primary/90",         "primary/90"],
        ["Secondary Fixed",          "secondary/90",       "secondary/90"],
        ["Tertiary Fixed",           "tertiary/90",        "tertiary/90"],
    ];

    // ── Step 3: find the M3 collection and its modes ──────────────────────────
    const allVars = figma.variables.getLocalVariables();
    const allCols = figma.variables.getLocalVariableCollections();

    // Find M3 collection -- try common names
    const m3Col = allCols.find(c =>
        c.name === "M3" || c.name === "M3 Color" || c.name === "Material 3" ||
        c.name === "Material Theme" || c.name.toLowerCase().includes("m3")
    );
    if (!m3Col) {
        post("warn", { text: "⚠ M3 collection not found. Expected a collection named 'M3', 'M3 Color', or 'Material 3'." });
        return { refCount, linked: 0, skipped: [], notFound: [] };
    }

    // Detect Light and Dark mode IDs by name
    const lightMode = m3Col.modes.find(m =>
        m.name.toLowerCase().includes("light") && !m.name.toLowerCase().includes("high")
    );
    const darkMode = m3Col.modes.find(m => m.name.toLowerCase().includes("dark"));
    if (!lightMode) {
        post("warn", { text: "⚠ Could not find Light mode in M3 collection." });
        return { refCount, linked: 0, skipped: [], notFound: [] };
    }
    const lightModeId = lightMode.modeId;
    const darkModeId  = darkMode ? darkMode.modeId : lightModeId;

    // Build lookup: varName → variable (for the M3 collection)
    const m3ByName = new Map();
    for (const v of allVars) {
        if (v.variableCollectionId === m3Col.id) {
            m3ByName.set(v.name, v);
        }
    }

    // Build lookup: refVarName → variable
    const refByName = new Map();
    for (const v of allVars) {
        if (v.variableCollectionId === refCol.id) {
            refByName.set(v.name, v);
        }
    }

    const linked = [], skipped = [], notFound = [], fallbacks = [];

    // ── Hex+name hybrid matching helpers ─────────────────────────────────────

    // Convert {r,g,b} (0-1) to lab for perceptual distance (simple approximation)
    function rgbToLab(r, g, b) {
        // sRGB → linear
        const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        const rl = lin(r), gl = lin(g), bl = lin(b);
        // linear → XYZ (D65)
        const x = rl * 0.4124 + gl * 0.3576 + bl * 0.1805;
        const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
        const z = rl * 0.0193 + gl * 0.1192 + bl * 0.9505;
        // XYZ → Lab
        const f = t => t > 0.008856 ? Math.pow(t, 1/3) : 7.787 * t + 16/116;
        return [116 * f(y/1.0) - 16, 500 * (f(x/0.9505) - f(y/1.0)), 200 * (f(y/1.0) - f(z/1.089))];
    }
    function deltaE(c1, c2) {
        const dl = c1[0]-c2[0], da = c1[1]-c2[1], db = c1[2]-c2[2];
        return Math.sqrt(dl*dl + da*da + db*db);
    }
    function getVarRGB(v, modeId) {
        const val = v.valuesByMode[modeId] || Object.values(v.valuesByMode)[0];
        if (val && typeof val === "object" && "r" in val) return val;
        return null;
    }

    // Build ref palette index: refVarId → { role, tone, lab, variable }
    // Used for hex scanning
    const refIndex = [];
    for (const [name, v] of refByName) {
        // name = "ref/palette/primary/40"
        const m = name.match(/ref\/palette\/([^/]+)\/(\d+)/);
        if (!m) continue;
        const rgb = getVarRGB(v, refModeId);
        if (!rgb) continue;
        refIndex.push({
            role: m[1], tone: parseInt(m[2]),
            lab: rgbToLab(rgb.r, rgb.g, rgb.b),
            variable: v, name
        });
    }

    /**
     * findBestRefMatch
     * ----------------
     * Hybrid hex+name match for one M3 variable and one mode.
     *
     * 1. Get current RGB value of the M3 variable in this mode
     * 2. Scan ref palette for all candidates within ΔE tolerance
     * 3. If one candidate → use it
     * 4. If multiple → filter to expected role, pick closest tone to spec
     * 5. If none within tolerance → use spec table step directly (flag as fallback)
     */
    function findBestRefMatch(m3Var, modeId, specStep) {
        const TOLERANCE = 8; // ΔE -- loose enough to catch minor kit deviations
        const rgb = getVarRGB(m3Var, modeId);

        // Spec table result -- always available as fallback
        const specRef = refByName.get(`ref/palette/${specStep}`);

        if (!rgb) return { ref: specRef, method: "spec-fallback" };

        const lab = rgbToLab(rgb.r, rgb.g, rgb.b);

        // Step A -- find all ref vars within tolerance
        const candidates = refIndex
            .map(entry => ({ role: entry.role, tone: entry.tone, lab: entry.lab, variable: entry.variable, name: entry.name, de: deltaE(lab, entry.lab) }))
            .filter(e => e.de < TOLERANCE)
            .sort((a, b) => a.de - b.de);

        if (candidates.length === 0) {
            // Nothing close -- use spec table
            return { ref: specRef, method: "spec-fallback", de: null };
        }

        if (candidates.length === 1) {
            return { ref: candidates[0].variable, method: "hex", de: candidates[0].de };
        }

        // Step B -- multiple candidates: filter by expected role from spec step
        // specStep = "secondary/10" → expectedRole = "secondary"
        const expectedRole = specStep ? specStep.split("/")[0] : null;
        const roleFiltered = expectedRole
            ? candidates.filter(c => c.role === expectedRole)
            : candidates;

        if (roleFiltered.length === 1) {
            return { ref: roleFiltered[0].variable, method: "hex+role", de: roleFiltered[0].de };
        }
        if (roleFiltered.length > 1) {
            // Pick closest ΔE within the correct role
            return { ref: roleFiltered[0].variable, method: "hex+role", de: roleFiltered[0].de };
        }

        // Role filter eliminated everything -- fall back to closest overall hex match
        return { ref: candidates[0].variable, method: "hex-closest", de: candidates[0].de };
    }

    // Helper: re-alias one M3 variable to best ref match for each mode
    function relinkVar(m3Name, lightStep, darkStep) {
        const m3Var = m3ByName.get(m3Name) || m3ByName.get(m3Name.replace("Schemes/", ""));
        if (!m3Var) { notFound.push(m3Name); return; }

        const lightMatch = findBestRefMatch(m3Var, lightModeId, lightStep);
        const darkMatch  = findBestRefMatch(m3Var, darkModeId,  darkStep);

        if (!lightMatch.ref) {
            skipped.push({ name: m3Name, reason: `No ref match found for light mode` });
            return;
        }

        m3Var.setValueForMode(lightModeId, aliasOf(lightMatch.ref));
        if (darkModeId !== lightModeId && darkMatch.ref) {
            m3Var.setValueForMode(darkModeId, aliasOf(darkMatch.ref));
        }

        // Flag fallbacks so user knows where kit diverges from spec
        if (lightMatch.method === "spec-fallback" || darkMatch.method === "spec-fallback") {
            fallbacks.push({ name: m3Name, lightMethod: lightMatch.method, darkMethod: darkMatch.method,
                             lightRef: lightMatch.ref.name, darkRef: darkMatch.ref ? darkMatch.ref.name : null });
        }
        linked.push(m3Name);
    }

    // ── Step 4: re-alias Schemes variables ───────────────────────────────────
    post("linkProgress", { text: "Linking M3 Scheme variables to ref palette…", pct: 25 });
    for (const [m3Name, lightStep, darkStep] of schemeMap) {
        relinkVar(m3Name, lightStep, darkStep);
    }

    // ── Step 5: re-alias State Layer variables ────────────────────────────────
    // State layer vars in M3 kit are typically named:
    //   "State Layers/Primary/0.08"  or  "State Layers/Primary/Opacity 8%"
    // We attempt both formats and the three standard opacities.
    const opacityVariants = [
        ["0.08", "neutral"],   // hover  -- we use neutral/10 as base for all state layers
        ["0.10", "neutral"],   // focus
        ["0.12", "neutral"],   // pressed (some kits)
        // Also try integer formats
        ["8%",   "neutral"],
        ["10%",  "neutral"],
        ["12%",  "neutral"],
    ];
    for (const [roleName, lightStep, darkStep] of stateRoles) {
        // Try all opacity sub-variable name formats
        for (const opSuffix of ["0.08", "0.10", "0.12", "0.16", "8%", "10%", "12%", "16%",
                                  "Hover", "Focus", "Pressed", "Drag"]) {
            const candidateNames = [
                `State Layers/${roleName}/${opSuffix}`,
                `State layers/${roleName}/${opSuffix}`,
                `State Layer/${roleName}/${opSuffix}`,
            ];
            for (const cn of candidateNames) {
                const stVar = m3ByName.get(cn);
                if (stVar) {
                    const lightRef = refByName.get(`ref/palette/${lightStep}`);
                    const darkRef  = refByName.get(`ref/palette/${darkStep}`) || lightRef;
                    if (lightRef) {
                        // Keep existing opacity value -- just update the base RGB alias
                        // by setting a new alias (the opacity will be re-applied at render)
                        stVar.setValueForMode(lightModeId, aliasOf(lightRef));
                        if (darkModeId !== lightModeId && darkRef)
                            stVar.setValueForMode(darkModeId, aliasOf(darkRef));
                        linked.push(cn);
                    }
                }
            }
        }
    }

    // ── Step 5.5: build sys + state-layer style → M3 variable maps ─────────────
    // Sys styles: styleNameToSysVar → sysToM3Names → M3/Schemes/* variable
    // State layer styles: name parse → M3/State Layers/* variable
    const sysToM3Names = {
        "sys/color/primary":                    "Schemes/Primary",
        "sys/color/on-primary":                 "Schemes/On Primary",
        "sys/color/primary-container":          "Schemes/Primary Container",
        "sys/color/on-primary-container":       "Schemes/On Primary Container",
        "sys/color/inverse-primary":            "Schemes/Inverse Primary",
        "sys/color/primary-fixed":              "Schemes/Primary Fixed",
        "sys/color/primary-fixed-dim":          "Schemes/Primary Fixed Dim",
        "sys/color/on-primary-fixed":           "Schemes/On Primary Fixed",
        "sys/color/on-primary-fixed-variant":   "Schemes/On Primary Fixed Variant",
        "sys/color/secondary":                  "Schemes/Secondary",
        "sys/color/on-secondary":               "Schemes/On Secondary",
        "sys/color/secondary-container":        "Schemes/Secondary Container",
        "sys/color/on-secondary-container":     "Schemes/On Secondary Container",
        "sys/color/secondary-fixed":            "Schemes/Secondary Fixed",
        "sys/color/secondary-fixed-dim":        "Schemes/Secondary Fixed Dim",
        "sys/color/on-secondary-fixed":         "Schemes/On Secondary Fixed",
        "sys/color/on-secondary-fixed-variant": "Schemes/On Secondary Fixed Variant",
        "sys/color/tertiary":                   "Schemes/Tertiary",
        "sys/color/on-tertiary":                "Schemes/On Tertiary",
        "sys/color/tertiary-container":         "Schemes/Tertiary Container",
        "sys/color/on-tertiary-container":      "Schemes/On Tertiary Container",
        "sys/color/tertiary-fixed":             "Schemes/Tertiary Fixed",
        "sys/color/tertiary-fixed-dim":         "Schemes/Tertiary Fixed Dim",
        "sys/color/on-tertiary-fixed":          "Schemes/On Tertiary Fixed",
        "sys/color/on-tertiary-fixed-variant":  "Schemes/On Tertiary Fixed Variant",
        "sys/color/error":                      "Schemes/Error",
        "sys/color/on-error":                   "Schemes/On Error",
        "sys/color/error-container":            "Schemes/Error Container",
        "sys/color/on-error-container":         "Schemes/On Error Container",
        "sys/color/background":                 "Schemes/Background",
        "sys/color/on-background":              "Schemes/On Background",
        "sys/color/surface":                    "Schemes/Surface",
        "sys/color/surface-dim":                "Schemes/Surface Dim",
        "sys/color/surface-bright":             "Schemes/Surface Bright",
        "sys/color/surface-container-lowest":   "Schemes/Surface Container Lowest",
        "sys/color/surface-container-low":      "Schemes/Surface Container Low",
        "sys/color/surface-container":          "Schemes/Surface Container",
        "sys/color/surface-container-high":     "Schemes/Surface Container High",
        "sys/color/surface-container-highest":  "Schemes/Surface Container Highest",
        "sys/color/on-surface":                 "Schemes/On Surface",
        "sys/color/surface-variant":            "Schemes/Surface Variant",
        "sys/color/on-surface-variant":         "Schemes/On Surface Variant",
        "sys/color/outline":                    "Schemes/Outline",
        "sys/color/outline-variant":            "Schemes/Outline Variant",
        "sys/color/inverse-surface":            "Schemes/Inverse Surface",
        "sys/color/inverse-on-surface":         "Schemes/Inverse On Surface",
        "sys/color/shadow":                     "Schemes/Shadow",
        "sys/color/scrim":                      "Schemes/Scrim",
        "sys/color/surface-tint":               "Schemes/Surface Tint",
    };

    // Build styleId → M3 variable map for sys styles
    const styleIdToM3Var = new Map();
    const sysStyleIds = new Set(); // track for deletion
    const refStyleIds = new Set(styleIdToRefVar.keys()); // track for deletion
    for (const style of figma.getLocalPaintStyles()) {
        const sysName = styleNameToSysVar(style.name);
        if (!sysName) continue;
        const m3Name = sysToM3Names[sysName];
        if (!m3Name) continue;
        const m3Var = m3ByName.get(m3Name) || m3ByName.get(m3Name.replace("Schemes/", ""));
        if (m3Var) {
            styleIdToM3Var.set(style.id, m3Var);
            sysStyleIds.add(style.id);
        }
    }

    // State layer styles: "state-layers/light/primary/opacity-0.08"
    // Primary target  → M3 Color collection: "sys/state/Primary/Opacity-08"
    // Fallback target → M3 collection:       "State Layers/Primary/Opacity-08"
    // Parse role name (camelCase or kebab-case → Title Case / Kebab for sys/state)
    function camelToTitle(s) {
        // "onPrimary" → "On Primary"
        return s.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()).trim();
    }
    function kebabToTitle(s) {
        return s.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }

    // Build a lookup for M3 Color variables (sys/state/* lives here)
    const m3ColorByName = new Map();
    if (m3ColorCol) {
        for (const v of figma.variables.getLocalVariables()) {
            if (v.variableCollectionId === m3ColorCol.id) m3ColorByName.set(v.name, v);
        }
    }

    const stateLayerStyleIds = new Set();
    for (const style of figma.getLocalPaintStyles()) {
        const snOrig = style.name;
        const snLow  = style.name.toLowerCase();
        const m = snLow.match(/state.?layers?\/(?:light|dark)\/([^/]+)\/opacity[.-]?(0?\.?\d+)/);
        if (!m) continue;
        // Extract role from ORIGINAL style name to preserve camelCase
        const origParts = snOrig.split("/");
        const lowParts  = snLow.split("/");
        const roleIdx   = lowParts.findIndex(p => p === m[1]);
        const roleRaw   = roleIdx >= 0 ? origParts[roleIdx] : m[1];
        const roleTitle = roleRaw.includes("-") ? kebabToTitle(roleRaw) : camelToTitle(roleRaw);
        // sys/state uses kebab-case multi-word roles: "On Primary" → "On-Primary"
        const roleKebab = roleTitle.replace(/\s+/g, "-");
        const raw   = m[2].replace("0.", "").replace(".", "");
        const opNum = raw.length === 1 ? "0" + raw : raw;
        const opKey = "Opacity-" + opNum;

        // ── Priority 1: sys/state/<Role-Kebab>/<opKey> in M3 Color collection ──
        const sysStateKey = "sys/state/" + roleKebab + "/" + opKey;
        const sysStateVar = m3ColorByName.get(sysStateKey);
        if (sysStateVar) {
            styleIdToM3Var.set(style.id, sysStateVar);
            stateLayerStyleIds.add(style.id);
            sysStyleIds.add(style.id);
            continue;
        }

        // ── Priority 2: State Layers/<Role Title>/<opKey> in old M3 collection ──
        const candidates = [
            "State Layers/" + roleTitle + "/" + opKey,
            "State layers/" + roleTitle + "/" + opKey,
            "State Layer/"  + roleTitle + "/" + opKey,
        ];
        for (const cn of candidates) {
            const stVar = m3ByName.get(cn);
            if (stVar) {
                styleIdToM3Var.set(style.id, stVar);
                stateLayerStyleIds.add(style.id);
                sysStyleIds.add(style.id);
                break;
            }
        }
    }

    // ── Step 5.6: walk relevant pages only -- skip utility/reference pages ─────
    // Pages like "Logos", "Shape", "Examples", "Styles", "Icons", "Utilities"
    // contain no M3 color style bindings. Walking them wastes seconds to minutes
    // on large files. We only walk pages that are likely to have styled nodes.
    const SKIP_PAGE_PATTERNS = [
        /^logos?$/i, /^icons?$/i, /^shapes?$/i, /^examples?$/i,
        /^styles?$/i, /^utilities$/i, /^utility$/i, /^assets?$/i,
        /^stickers?$/i, /^illustrations?$/i, /^guidelines?$/i,
        /^cover$/i, /^about$/i, /^changelog$/i, /^readme$/i,
        /^elevation$/i, /^typescale$/i, /^typography$/i, /^motion$/i,
        /^spacing$/i, /^grid$/i, /^layout$/i,
    ];
    function shouldSkipPage(page) {
        const n = page.name.trim();
        for (var i = 0; i < SKIP_PAGE_PATTERNS.length; i++) {
            if (SKIP_PAGE_PATTERNS[i].test(n)) return true;
        }
        return false;
    }

    const pages = figma.root.children;
    const pagesToWalk = [];
    for (var pi = 0; pi < pages.length; pi++) {
        if (!shouldSkipPage(pages[pi])) pagesToWalk.push(pages[pi]);
    }

    post("linkProgress", { text: "Rebuilding nodes from styles to variables…", pct: 45 });

    let rebound = 0;
    for (var wi = 0; wi < pagesToWalk.length; wi++) {
        const page = pagesToWalk[wi];
        const pct = 45 + Math.round((wi / pagesToWalk.length) * 35); // 45→80
        post("linkProgress", { text: "Rebuilding nodes… page " + (wi + 1) + " of " + pagesToWalk.length + " (" + page.name + ")", pct: pct });
        const allNodes = page.findAll(function(n) { return "fills" in n || "strokes" in n; });
        for (var ni = 0; ni < allNodes.length; ni++) {
            const node = allNodes[ni];
            for (var fi = 0; fi < 2; fi++) {
                const field = fi === 0 ? "fills" : "strokes";
                const styleIdField = fi === 0 ? "fillStyleId" : "strokeStyleId";
                const styleId = node[styleIdField];
                if (!styleId) continue;
                const targetVar = styleIdToRefVar.get(styleId) || styleIdToM3Var.get(styleId);
                if (!targetVar) continue;
                try {
                    node[styleIdField] = "";
                    const paints = node[field];
                    const workPaints = (Array.isArray(paints) && paints.length > 0)
                        ? paints
                        : [{ type: "SOLID", color: { r: 1, g: 1, b: 1 }, opacity: 1 }];
                    if (workPaints.some(function(p) { return p.type === "SOLID"; })) {
                        node[field] = workPaints.map(function(p) {
                            return p.type === "SOLID" ? clonePaint(p, targetVar) : p;
                        });
                        rebound += 1;
                    }
                } catch (_) {}
            }
        }
    }

    post("linkProgress", { text: "Cleaning up styles…", pct: 85 });
    // ── Step 5.7: delete ref and sys color styles ─────────────────────────────
    // Nodes no longer reference these styles -- safe to remove.
    let stylesDeleted = 0;
    for (const style of figma.getLocalPaintStyles()) {
        const isRef = refStyleIds.has(style.id);
        const isSys = sysStyleIds.has(style.id);
        if (isRef || isSys) {
            try { style.remove(); stylesDeleted += 1; } catch (_) {}
        }
    }

    return { refCount, linked: linked.length, skipped, notFound, fallbacks, rebound, stylesDeleted };
}


/**
 * linkCompToM3
 * ------------
 * Re-aliases every comp/* token from sys/color/* (our generated M3 Color
 * collection) to the equivalent variable in the existing M3 collection
 * (Schemes/Primary, Schemes/On Primary, etc).
 * After relinking, deletes the M3 Color collection -- it's no longer needed.
 * Component tokens now sit one step closer to the source:
 *   comp/* → M3/Schemes/* -> ref/palette/*
 */
function linkCompToM3(options) {
    var deleteMColor = !(options && options.deleteMColor === false);
    invalidateVarCache(); // fresh snapshot
    // ── sys/color/* name → M3 kit variable name ───────────────────────────────
    // Covers all roles used in comp tokens. State tokens (sys/state/*) are
    // handled separately -- they stay as-is since M3 State Layers are already
    // linked by linkRefToM3.
    const sysToM3 = {
        "sys/color/primary":                    "Schemes/Primary",
        "sys/color/on-primary":                 "Schemes/On Primary",
        "sys/color/primary-container":          "Schemes/Primary Container",
        "sys/color/on-primary-container":       "Schemes/On Primary Container",
        "sys/color/inverse-primary":            "Schemes/Inverse Primary",
        "sys/color/primary-fixed":              "Schemes/Primary Fixed",
        "sys/color/primary-fixed-dim":          "Schemes/Primary Fixed Dim",
        "sys/color/on-primary-fixed":           "Schemes/On Primary Fixed",
        "sys/color/on-primary-fixed-variant":   "Schemes/On Primary Fixed Variant",
        "sys/color/secondary":                  "Schemes/Secondary",
        "sys/color/on-secondary":               "Schemes/On Secondary",
        "sys/color/secondary-container":        "Schemes/Secondary Container",
        "sys/color/on-secondary-container":     "Schemes/On Secondary Container",
        "sys/color/secondary-fixed":            "Schemes/Secondary Fixed",
        "sys/color/secondary-fixed-dim":        "Schemes/Secondary Fixed Dim",
        "sys/color/on-secondary-fixed":         "Schemes/On Secondary Fixed",
        "sys/color/on-secondary-fixed-variant": "Schemes/On Secondary Fixed Variant",
        "sys/color/tertiary":                   "Schemes/Tertiary",
        "sys/color/on-tertiary":                "Schemes/On Tertiary",
        "sys/color/tertiary-container":         "Schemes/Tertiary Container",
        "sys/color/on-tertiary-container":      "Schemes/On Tertiary Container",
        "sys/color/tertiary-fixed":             "Schemes/Tertiary Fixed",
        "sys/color/tertiary-fixed-dim":         "Schemes/Tertiary Fixed Dim",
        "sys/color/on-tertiary-fixed":          "Schemes/On Tertiary Fixed",
        "sys/color/on-tertiary-fixed-variant":  "Schemes/On Tertiary Fixed Variant",
        "sys/color/error":                      "Schemes/Error",
        "sys/color/on-error":                   "Schemes/On Error",
        "sys/color/error-container":            "Schemes/Error Container",
        "sys/color/on-error-container":         "Schemes/On Error Container",
        "sys/color/background":                 "Schemes/Background",
        "sys/color/on-background":              "Schemes/On Background",
        "sys/color/surface":                    "Schemes/Surface",
        "sys/color/surface-dim":                "Schemes/Surface Dim",
        "sys/color/surface-bright":             "Schemes/Surface Bright",
        "sys/color/surface-container-lowest":   "Schemes/Surface Container Lowest",
        "sys/color/surface-container-low":      "Schemes/Surface Container Low",
        "sys/color/surface-container":          "Schemes/Surface Container",
        "sys/color/surface-container-high":     "Schemes/Surface Container High",
        "sys/color/surface-container-highest":  "Schemes/Surface Container Highest",
        "sys/color/on-surface":                 "Schemes/On Surface",
        "sys/color/surface-variant":            "Schemes/Surface Variant",
        "sys/color/on-surface-variant":         "Schemes/On Surface Variant",
        "sys/color/outline":                    "Schemes/Outline",
        "sys/color/outline-variant":            "Schemes/Outline Variant",
        "sys/color/inverse-surface":            "Schemes/Inverse Surface",
        "sys/color/inverse-on-surface":         "Schemes/Inverse On Surface",
        "sys/color/shadow":                     "Schemes/Shadow",
        "sys/color/scrim":                      "Schemes/Scrim",
        "sys/color/surface-tint":               "Schemes/Surface Tint",
    };

    const allVars = figma.variables.getLocalVariables();
    const allCols = figma.variables.getLocalVariableCollections();

    // Find collections
    const compCol  = getCollection("Component Tokens");
    const m3Col    = allCols.find(c =>
        c.name === "M3" || c.name === "Material 3" ||
        (c.name.toLowerCase().includes("m3") && !c.name.includes("Color") &&
         !c.name.includes("Shape") && !c.name.includes("Spacing") &&
         !c.name.includes("Elevation") && !c.name.includes("Motion") &&
         !c.name.includes("Opacity") && !c.name.includes("Typescale"))
    );
    const m3ColorCol = getCollection("M3 Color");

    if (!compCol) {
        // Component Tokens are now created from Bind tab Step 1 -- silently skip if absent.
        return { relinked: 0, skipped: 0, deleted: false };
    }
    if (!m3Col) {
        // No pre-existing M3 variable collection -- silently skip comp relinking.
        return { relinked: 0, skipped: 0, deleted: false };
    }

    // Build lookup: M3 variable name → variable
    const m3ByName = new Map();
    for (const v of allVars) {
        if (v.variableCollectionId === m3Col.id) m3ByName.set(v.name, v);
    }

    // Build lookup: sys/color/* name → M3 variable
    // Also try without "Schemes/" prefix for kit variants that use flat names
    const sysToM3Var = new Map();
    for (const [sysName, m3Name] of Object.entries(sysToM3)) {
        const m3Var = m3ByName.get(m3Name) || m3ByName.get(m3Name.replace("Schemes/", ""));
        if (m3Var) sysToM3Var.set(sysName, m3Var);
    }

    // Build lookup: sys/state/* name → M3/State Layers/* variable
    // sys/state/On-Primary/Opacity-08 → State Layers/On Primary/Opacity-08
    // Pure name transformation -- no hardcoded table needed.
    const sysStateToM3Var = new Map();
    for (const v of allVars) {
        if (v.variableCollectionId !== m3Col.id) continue;
        // M3 variable name can be either:
        //   "State Layers/On Primary/Opacity-08"  (full path)
        //   "On Primary/Opacity-08"               (relative, group = State Layers)
        let roleTitle = null, opKey = null;

        const m1 = v.name.match(/^State [Ll]ayers?\/(.+)\/(Opacity-\d+)$/i);
        if (m1) { roleTitle = m1[1].trim(); opKey = m1[2]; }

        if (!roleTitle) {
            const m2 = v.name.match(/^(.+)\/(Opacity-\d+)$/);
            if (m2 && (v.name.includes("Primary") || v.name.includes("Secondary") ||
                       v.name.includes("Tertiary") || v.name.includes("Error") ||
                       v.name.includes("Surface"))) {
                roleTitle = m2[1].trim(); opKey = m2[2];
            }
        }

        if (!roleTitle || !opKey) continue;
        const roleKebab = roleTitle.replace(/\s+/g, "-");
        const sysKey = `sys/state/${roleKebab}/${opKey}`;
        sysStateToM3Var.set(sysKey, v);
    }

    // Get comp collection mode
    const [compModeId] = ensureModes(compCol, ["Value"]);

    // Walk all comp/* variables and re-alias to M3 variable
    // Handles both sys/color/* and sys/state/* aliases
    let relinked = 0, skipped = 0;
    for (const v of allVars) {
        if (v.variableCollectionId !== compCol.id) continue;
        for (const modeId of Object.keys(v.valuesByMode)) {
            const val = v.valuesByMode[modeId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") continue;
            const aliasedVar = allVars.find(av => av.id === val.id);
            if (!aliasedVar) continue;

            // Try sys/color/* first, then sys/state/*
            let m3Target = sysToM3Var.get(aliasedVar.name)
                        || sysStateToM3Var.get(aliasedVar.name);

            // Fallback for unmatched sys/state/* (e.g. Opacity-12 not in M3 State Layers):
            // Extract role + opacity from the sys/state name and search M3 collection broadly
            if (!m3Target && aliasedVar.name.startsWith("sys/state/")) {
                const stParts = aliasedVar.name.split("/"); // ["sys","state","On-Surface","Opacity-12"]
                if (stParts.length >= 4) {
                    const roleKebab = stParts[2]; // "On-Surface"
                    const opKey = stParts[3];      // "Opacity-12"
                    const roleTitle = roleKebab.replace(/-/g, " "); // "On Surface"
                    // Search M3 collection for any variable containing this role + opacity
                    for (const [name, mVar] of m3ByName) {
                        if (name.includes(roleTitle) && name.includes(opKey)) {
                            m3Target = mVar;
                            break;
                        }
                    }
                }
            }

            if (m3Target) {
                try {
                    v.setValueForMode(compModeId, aliasOf(m3Target));
                    relinked += 1;
                } catch (_) { skipped += 1; }
            }
            break;
        }
    }

    // Delete M3 Color collection -- only when caller requests it (deleteMColor=true).
    // When called from handleGenerateCompTokens we preserve M3 Color so sys/color/*
    // and sys/state/* variables remain available for subsequent operations.
    let deleted = false;
    if (deleteMColor && m3ColorCol) {
        try {
            const m3ColorVars = figma.variables.getLocalVariables()
                .filter(v => v.variableCollectionId === m3ColorCol.id);
            for (const v of m3ColorVars) { try { v.remove(); } catch (_) {} }
            const remaining = figma.variables.getLocalVariables()
                .filter(v => v.variableCollectionId === m3ColorCol.id);
            if (remaining.length === 0) { m3ColorCol.remove(); deleted = true; }
        } catch (_) {}
    }

    return { relinked, skipped, deleted };
}


/**
 * createComponentElevationTokens
 * --------------------------------
 * FLOAT variables aliasing sys/elevation/* -- documentation only.
 * Not bindable to Figma effect styles but provides Flutter code syntax
 * for devs implementing MaterialStateProperty<double> elevation.
 */
function createComponentElevationTokens(componentCol, elevationCol) {
    if (!elevationCol) return 0;
    const [modeId] = ensureModes(componentCol, ["Value"]);
    // [token-name, sys/elevation/* source, Flutter code syntax]
    // Elevation levels: level0=0, level1=1, level2=3, level3=6, level4=8, level5=12
    const tokens = [
        // ── Elevated button -- only button type with variable elevation ────────
        ["comp/button/elevated/container-elevation",          "sys/elevation/level1", "ButtonStyle(elevation: MaterialStateProperty.resolveWith((s) { if (s.contains(MaterialState.disabled)) return 0; if (s.contains(MaterialState.hovered)) return 3; return 1; }))"],
        // ── Filled / tonal / outlined / text -- flat (level0 always) ──────────
        ["comp/button/filled/container-elevation",            "sys/elevation/level0", "ButtonStyle(elevation: MaterialStatePropertyAll(0))"],
        ["comp/button/tonal/container-elevation",             "sys/elevation/level0", "ButtonStyle(elevation: MaterialStatePropertyAll(0))"],
        ["comp/button/outlined/container-elevation",          "sys/elevation/level0", "ButtonStyle(elevation: MaterialStatePropertyAll(0))"],
        ["comp/button/text/container-elevation",              "sys/elevation/level0", "ButtonStyle(elevation: MaterialStatePropertyAll(0))"],
        // ── FAB ───────────────────────────────────────────────────────────────
        ["comp/fab/primary-container/container-elevation",              "sys/elevation/level3", "FloatingActionButton.styleFrom(elevation: 6, focusElevation: 6, hoverElevation: 8, highlightElevation: 6)"],
        ["comp/fab/small/container-elevation",                "sys/elevation/level3", "FloatingActionButton.small(elevation: 6)"],
        ["comp/fab/large/container-elevation",                "sys/elevation/level3", "FloatingActionButton.large(elevation: 6)"],
        ["comp/fab/extended/container-elevation",             "sys/elevation/level3", "FloatingActionButton.extended(elevation: 6)"],
        // ── Cards ─────────────────────────────────────────────────────────────
        ["comp/card/elevated/container-elevation",            "sys/elevation/level1", "Card(elevation: 1)"],
        ["comp/card/elevated/hover-container-elevation",      "sys/elevation/level2", "// Card hover elevation: 3dp"],
        ["comp/card/filled/container-elevation",              "sys/elevation/level0", "Card(elevation: 0)"],
        ["comp/card/outlined/container-elevation",            "sys/elevation/level0", "Card(elevation: 0)"],
        // ── Navigation drawer ─────────────────────────────────────────────────
        ["comp/navigation-drawer/modal-container-elevation",  "sys/elevation/level1", "Drawer(elevation: 1)"],
        // ── Bottom sheet ──────────────────────────────────────────────────────
        // ── Dialog ────────────────────────────────────────────────────────────
        ["comp/dialog/container-elevation",                   "sys/elevation/level3", "AlertDialog(elevation: 6)"],
        // ── Menu ──────────────────────────────────────────────────────────────
        // ── Tooltip ───────────────────────────────────────────────────────────
        ["comp/tooltip/container-elevation",                  "sys/elevation/level2", "// Tooltip elevation: 3dp"],
    ];
    let count = 0;
    for (const [name, source, flutterSyntax] of tokens) {
        const sourceVar = findVariable(source, elevationCol) || findVariable(source);
        const variable = getOrCreateVariable(name, componentCol, "FLOAT");
        if (sourceVar) {
            try { variable.setValueForMode(modeId, aliasOf(sourceVar)); } catch (_) {}
        }
        setCodeSyntax(variable, name, name, flutterSyntax);
        count += 1;
    }
    return count;
}

/**
 * createComponentTypographyTokens
 * ---------------------------------
 * STRING variables -- documentation only, not bindable to Figma text styles.
 * Value = Flutter textTheme property name.
 * Code syntax = full Flutter expression for dev handoff.
 */
function createComponentTypographyTokens(componentCol) {
    const [modeId] = ensureModes(componentCol, ["Value"]);
    // [token-name, string value, Flutter code syntax]
    const tokens = [
        // ── Buttons ───────────────────────────────────────────────────────────
        ["comp/button/elevated/label-text-style",             "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/button/filled/label-text-style",               "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/button/outlined/label-text-style",             "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/button/text/label-text-style",                 "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/button/tonal/label-text-style",                "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        // ── Toggle buttons ────────────────────────────────────────────────────
        ["comp/toggle-button/elevated/label-text-style",      "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/toggle-button/filled/label-text-style",        "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/toggle-button/outlined/label-text-style",      "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        ["comp/toggle-button/tonal/label-text-style",         "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        // ── Chips ─────────────────────────────────────────────────────────────
        ["comp/chip/assist/label-text-style",                 "sys/typescale/label-small",    "Theme.of(context).textTheme.labelSmall"],
        ["comp/chip/filter/label-text-style",                 "sys/typescale/label-small",    "Theme.of(context).textTheme.labelSmall"],
        ["comp/chip/input/label-text-style",                  "sys/typescale/label-small",    "Theme.of(context).textTheme.labelSmall"],
        ["comp/chip/suggestion/label-text-style",             "sys/typescale/label-small",    "Theme.of(context).textTheme.labelSmall"],
        // ── Text fields ───────────────────────────────────────────────────────
        ["comp/text-field/outlined/input-text-style",         "sys/typescale/body-large",     "Theme.of(context).textTheme.bodyLarge"],
        ["comp/text-field/outlined/label-text-style",         "sys/typescale/body-small",     "Theme.of(context).textTheme.bodySmall"],
        ["comp/text-field/outlined/helper-text-style",        "sys/typescale/body-small",     "Theme.of(context).textTheme.bodySmall"],
        ["comp/text-field/filled/input-text-style",           "sys/typescale/body-large",     "Theme.of(context).textTheme.bodyLarge"],
        ["comp/text-field/filled/label-text-style",           "sys/typescale/body-small",     "Theme.of(context).textTheme.bodySmall"],
        ["comp/text-field/filled/helper-text-style",          "sys/typescale/body-small",     "Theme.of(context).textTheme.bodySmall"],
        // ── Navigation ────────────────────────────────────────────────────────
        ["comp/navigation-bar/label-text-style",              "sys/typescale/label-medium",   "Theme.of(context).textTheme.labelMedium"],
        ["comp/navigation-rail/label-text-style",             "sys/typescale/label-medium",   "Theme.of(context).textTheme.labelMedium"],
        ["comp/navigation-drawer/headline-text-style",        "sys/typescale/title-small",    "Theme.of(context).textTheme.titleSmall"],
        ["comp/navigation-drawer/label-text-style",           "sys/typescale/label-medium",   "Theme.of(context).textTheme.labelMedium"],
        // ── Top app bar ───────────────────────────────────────────────────────
        // ── Bottom app bar ────────────────────────────────────────────────────
        // ── FAB extended ──────────────────────────────────────────────────────
        ["comp/fab/extended/label-text-style",                "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        // ── Lists ─────────────────────────────────────────────────────────────
        // ── Badge ─────────────────────────────────────────────────────────────
        ["comp/badge/label-text-style",                       "sys/typescale/label-small",    "Theme.of(context).textTheme.labelSmall"],
        // ── Tooltip ───────────────────────────────────────────────────────────
        ["comp/tooltip/label-text-style",                     "sys/typescale/body-small",     "Theme.of(context).textTheme.bodySmall"],
        ["comp/tooltip/rich/title-text-style",                "sys/typescale/title-small",    "Theme.of(context).textTheme.titleSmall"],
        ["comp/tooltip/rich/body-text-style",                 "sys/typescale/body-small",     "Theme.of(context).textTheme.bodySmall"],
        // ── Snackbar ──────────────────────────────────────────────────────────
        ["comp/snackbar/supporting-text-style",               "sys/typescale/body-medium",    "Theme.of(context).textTheme.bodyMedium"],
        // ── Dialog ────────────────────────────────────────────────────────────
        ["comp/dialog/headline-text-style",                   "sys/typescale/headline-small", "Theme.of(context).textTheme.headlineSmall"],
        ["comp/dialog/supporting-text-style",                 "sys/typescale/body-medium",    "Theme.of(context).textTheme.bodyMedium"],
        // ── Date / time picker ────────────────────────────────────────────────
        // ── Tab ───────────────────────────────────────────────────────────────
        ["comp/tab/label-text-style",                         "sys/typescale/title-small",    "Theme.of(context).textTheme.titleSmall"],
        ["comp/tab/secondary/label-text-style",               "sys/typescale/title-small",    "Theme.of(context).textTheme.titleSmall"],
        // ── Segmented button ──────────────────────────────────────────────────
        ["comp/segmented-button/label-text-style",            "sys/typescale/label-large",    "Theme.of(context).textTheme.labelLarge"],
        // ── Search ────────────────────────────────────────────────────────────
        ["comp/search/input-text-style",                      "sys/typescale/body-large",     "Theme.of(context).textTheme.bodyLarge"],
        // ── Dropdown menu ─────────────────────────────────────────────────────
        // ── Slider ────────────────────────────────────────────────────────────
        ["comp/slider/label-text-style",                      "sys/typescale/label-medium",   "Theme.of(context).textTheme.labelMedium"],
    ];
    let count = 0;
    for (const [name, value, flutterSyntax] of tokens) {
        const variable = getOrCreateVariable(name, componentCol, "STRING");
        try { variable.setValueForMode(
            componentCol.modes[0].modeId,
            value
        ); } catch (_) {}
        setCodeSyntax(variable, name, name, flutterSyntax);
        count += 1;
    }
    return count;
}

function createSysColorTokens(colorCol, lightModeId, darkModeId, refCol) {
    var _a;
    const map = [
        ["sys/color/primary", "ref/palette/primary/40", "ref/palette/primary/80", "Theme.of(context).colorScheme.primary"],
        ["sys/color/on-primary", "ref/palette/primary/100", "ref/palette/primary/20", "Theme.of(context).colorScheme.onPrimary"],
        ["sys/color/primary-container", "ref/palette/primary/90", "ref/palette/primary/30", "Theme.of(context).colorScheme.primaryContainer"],
        ["sys/color/on-primary-container", "ref/palette/primary/10", "ref/palette/primary/90", "Theme.of(context).colorScheme.onPrimaryContainer"],
        ["sys/color/secondary", "ref/palette/secondary/40", "ref/palette/secondary/80", "Theme.of(context).colorScheme.secondary"],
        ["sys/color/on-secondary", "ref/palette/secondary/100", "ref/palette/secondary/20", "Theme.of(context).colorScheme.onSecondary"],
        ["sys/color/secondary-container", "ref/palette/secondary/90", "ref/palette/secondary/30", "Theme.of(context).colorScheme.secondaryContainer"],
        ["sys/color/on-secondary-container", "ref/palette/secondary/10", "ref/palette/secondary/90", "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["sys/color/tertiary", "ref/palette/tertiary/40", "ref/palette/tertiary/80", "Theme.of(context).colorScheme.tertiary"],
        ["sys/color/on-tertiary", "ref/palette/tertiary/100", "ref/palette/tertiary/20", "Theme.of(context).colorScheme.onTertiary"],
        ["sys/color/tertiary-container", "ref/palette/tertiary/90", "ref/palette/tertiary/30", "Theme.of(context).colorScheme.tertiaryContainer"],
        ["sys/color/on-tertiary-container", "ref/palette/tertiary/10", "ref/palette/tertiary/90", "Theme.of(context).colorScheme.onTertiaryContainer"],
        ["sys/color/error", "ref/palette/error/40", "ref/palette/error/80", "Theme.of(context).colorScheme.error"],
        ["sys/color/on-error", "ref/palette/error/100", "ref/palette/error/20", "Theme.of(context).colorScheme.onError"],
        ["sys/color/error-container", "ref/palette/error/90", "ref/palette/error/30", "Theme.of(context).colorScheme.errorContainer"],
        ["sys/color/on-error-container", "ref/palette/error/10", "ref/palette/error/90", "Theme.of(context).colorScheme.onErrorContainer"],
        ["sys/color/background", "ref/palette/neutral/99", "ref/palette/neutral/10", "Theme.of(context).colorScheme.background"],
        ["sys/color/on-background", "ref/palette/neutral/10", "ref/palette/neutral/90", "Theme.of(context).colorScheme.onBackground"],
        ["sys/color/surface", "ref/palette/neutral/98", "ref/palette/neutral/10", "Theme.of(context).colorScheme.surface"],
        ["sys/color/surface-dim", "ref/palette/neutral/87", "ref/palette/neutral/6", "Theme.of(context).colorScheme.surfaceDim"],
        ["sys/color/surface-bright", "ref/palette/neutral/98", "ref/palette/neutral/24", "Theme.of(context).colorScheme.surfaceBright"],
        ["sys/color/surface-container-lowest", "ref/palette/neutral/100", "ref/palette/neutral/4", "Theme.of(context).colorScheme.surfaceContainerLowest"],
        ["sys/color/surface-container-low", "ref/palette/neutral/96", "ref/palette/neutral/10", "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["sys/color/surface-container", "ref/palette/neutral/94", "ref/palette/neutral/12", "Theme.of(context).colorScheme.surfaceContainer"],
        ["sys/color/surface-container-high", "ref/palette/neutral/92", "ref/palette/neutral/17", "Theme.of(context).colorScheme.surfaceContainerHigh"],
        ["sys/color/surface-container-highest", "ref/palette/neutral/90", "ref/palette/neutral/22", "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["sys/color/on-surface", "ref/palette/neutral/10", "ref/palette/neutral/90", "Theme.of(context).colorScheme.onSurface"],
        ["sys/color/surface-variant", "ref/palette/neutral-variant/90", "ref/palette/neutral-variant/30", "Theme.of(context).colorScheme.surfaceVariant"],
        ["sys/color/on-surface-variant", "ref/palette/neutral-variant/30", "ref/palette/neutral-variant/80", "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["sys/color/outline", "ref/palette/neutral-variant/50", "ref/palette/neutral-variant/60", "Theme.of(context).colorScheme.outline"],
        ["sys/color/outline-variant", "ref/palette/neutral-variant/80", "ref/palette/neutral-variant/30", "Theme.of(context).colorScheme.outlineVariant"],
        ["sys/color/inverse-surface", "ref/palette/neutral/20", "ref/palette/neutral/90", "Theme.of(context).colorScheme.inverseSurface"],
        ["sys/color/inverse-on-surface", "ref/palette/neutral/95", "ref/palette/neutral/20", "Theme.of(context).colorScheme.onInverseSurface"],
        ["sys/color/inverse-primary", "ref/palette/primary/80", "ref/palette/primary/40", "Theme.of(context).colorScheme.inversePrimary"],
        ["sys/color/shadow",                   "ref/palette/neutral/0",            "ref/palette/neutral/0",            "Theme.of(context).colorScheme.shadow"],
        ["sys/color/scrim",                    "ref/palette/neutral/0",            "ref/palette/neutral/0",            "Theme.of(context).colorScheme.scrim"],
        // Fixed colours (M3 2023 additions -- same tonal value in both modes)
        ["sys/color/primary-fixed",            "ref/palette/primary/90",           "ref/palette/primary/90",           "Theme.of(context).colorScheme.primaryFixed"],
        ["sys/color/primary-fixed-dim",        "ref/palette/primary/80",           "ref/palette/primary/80",           "Theme.of(context).colorScheme.primaryFixedDim"],
        ["sys/color/on-primary-fixed",         "ref/palette/primary/10",           "ref/palette/primary/10",           "Theme.of(context).colorScheme.onPrimaryFixed"],
        ["sys/color/on-primary-fixed-variant", "ref/palette/primary/30",           "ref/palette/primary/30",           "Theme.of(context).colorScheme.onPrimaryFixedVariant"],
        ["sys/color/secondary-fixed",          "ref/palette/secondary/90",         "ref/palette/secondary/90",         "Theme.of(context).colorScheme.secondaryFixed"],
        ["sys/color/secondary-fixed-dim",      "ref/palette/secondary/80",         "ref/palette/secondary/80",         "Theme.of(context).colorScheme.secondaryFixedDim"],
        ["sys/color/on-secondary-fixed",       "ref/palette/secondary/10",         "ref/palette/secondary/10",         "Theme.of(context).colorScheme.onSecondaryFixed"],
        ["sys/color/on-secondary-fixed-variant","ref/palette/secondary/30",        "ref/palette/secondary/30",         "Theme.of(context).colorScheme.onSecondaryFixedVariant"],
        ["sys/color/tertiary-fixed",           "ref/palette/tertiary/90",          "ref/palette/tertiary/90",          "Theme.of(context).colorScheme.tertiaryFixed"],
        ["sys/color/tertiary-fixed-dim",       "ref/palette/tertiary/80",          "ref/palette/tertiary/80",          "Theme.of(context).colorScheme.tertiaryFixedDim"],
        ["sys/color/on-tertiary-fixed",        "ref/palette/tertiary/10",          "ref/palette/tertiary/10",          "Theme.of(context).colorScheme.onTertiaryFixed"],
        ["sys/color/on-tertiary-fixed-variant","ref/palette/tertiary/30",          "ref/palette/tertiary/30",          "Theme.of(context).colorScheme.onTertiaryFixedVariant"],
        // Surface tint (primary colour at low opacity overlay)
        ["sys/color/surface-tint",             "ref/palette/primary/40",           "ref/palette/primary/80",           "Theme.of(context).colorScheme.surfaceTint"],
        // ── Extended semantic roles ───────────────────────────────────────────
        // Only created if the ref palette for that role was generated
        // success -- HCT from configurable hex (default #11AF4B)
        ...(findVariable("ref/palette/success/40", refCol) ? [
            ["sys/color/success",              "ref/palette/success/40",  "ref/palette/success/80",  "// colorScheme.success (custom extension)"],
            ["sys/color/on-success",           "ref/palette/success/100", "ref/palette/success/20",  "// colorScheme.onSuccess (custom extension)"],
            ["sys/color/success-container",    "ref/palette/success/90",  "ref/palette/success/30",  "// colorScheme.successContainer (custom extension)"],
            ["sys/color/on-success-container", "ref/palette/success/10",  "ref/palette/success/90",  "// colorScheme.onSuccessContainer (custom extension)"],
        ] : []),
        // warning -- HCT from configurable hex (default #FF7300)
        ...(findVariable("ref/palette/warning/40", refCol) ? [
            ["sys/color/warning",              "ref/palette/warning/40",  "ref/palette/warning/80",  "// colorScheme.warning (custom extension)"],
            ["sys/color/on-warning",           "ref/palette/warning/100", "ref/palette/warning/20",  "// colorScheme.onWarning (custom extension)"],
            ["sys/color/warning-container",    "ref/palette/warning/90",  "ref/palette/warning/30",  "// colorScheme.warningContainer (custom extension)"],
            ["sys/color/on-warning-container", "ref/palette/warning/10",  "ref/palette/warning/90",  "// colorScheme.onWarningContainer (custom extension)"],
        ] : []),
    ];
    let count = 0;
    for (const [name, lightRef, darkRef, syntax] of map) {
        const variable = getOrCreateVariable(name, colorCol, "COLOR");
        const lightVar = findVariable(lightRef, refCol);
        const darkVar = (_a = findVariable(darkRef, refCol)) !== null && _a !== void 0 ? _a : lightVar;
        if (lightVar)
            variable.setValueForMode(lightModeId, aliasOf(lightVar));
        if (darkVar)
            variable.setValueForMode(darkModeId, aliasOf(darkVar));
        setCodeSyntax(variable, syntax, name, syntax);
        count += 1;
    }

    // ── Positive/Negative -- alias success/error at sys level ─────────────────
    const positiveAliases = findVariable("sys/color/success", colorCol) ? [
        ["sys/color/positive",              "sys/color/success",              "sys/color/on-success",           "// colorScheme.positive (alias of success)"],
        ["sys/color/on-positive",           "sys/color/on-success",           "sys/color/on-success",           "// colorScheme.onPositive"],
        ["sys/color/positive-container",    "sys/color/success-container",    "sys/color/success-container",    "// colorScheme.positiveContainer"],
        ["sys/color/on-positive-container", "sys/color/on-success-container", "sys/color/on-success-container", "// colorScheme.onPositiveContainer"],
    ] : [];
    const negativeAliases = [
        ["sys/color/negative",              "sys/color/error",                "sys/color/error",                "// colorScheme.negative (alias of error)"],
        ["sys/color/on-negative",           "sys/color/on-error",             "sys/color/on-error",             "// colorScheme.onNegative"],
        ["sys/color/negative-container",    "sys/color/error-container",      "sys/color/error-container",      "// colorScheme.negativeContainer"],
        ["sys/color/on-negative-container", "sys/color/on-error-container",   "sys/color/on-error-container",   "// colorScheme.onNegativeContainer"],
    ];
    const aliasMap = [...positiveAliases, ...negativeAliases];
    for (const [name, lightSrc, darkSrc, syntax] of aliasMap) {
        const variable = getOrCreateVariable(name, colorCol, "COLOR");
        const lightVar = findVariable(lightSrc, colorCol);
        const darkVar  = findVariable(darkSrc,  colorCol) || lightVar;
        if (lightVar) variable.setValueForMode(lightModeId, aliasOf(lightVar));
        if (darkVar)  variable.setValueForMode(darkModeId,  aliasOf(darkVar));
        setCodeSyntax(variable, syntax, name, syntax);
        count += 1;
    }

    return count;
}
function createStateTokens(colorCol, lightModeId, darkModeId, refCol) {
    // sys/state/* COLOR variables store baked RGBA (color + opacity in one value).
    // This is the correct Figma approach -- same as the official M3 kit.
    //
    // Why baked and not aliased:
    //   Figma cannot alias a COLOR variable and independently set its alpha.
    //   Aliasing sys/color/primary gives { r, g, b, a:1.0 } -- opacity is lost.
    //   Baking { r, g, b, a:0.08 } into the variable preserves both.
    //
    // How it works on nodes:
    //   State layer node fill → bound to sys/state/Primary/Opacity-08
    //   This sets fill color + fill opacity in one binding.
    //   Only the fill is affected -- children (text, icons) are untouched.
    //   This is identical to how the official M3 Figma kit works.
    //
    // Trade-off: baked RGB becomes stale if brand color changes.
    //   Fix: run Generate Colors -- regenerates all sys/state/* in one click.
    //
    // Opacity meanings (M3 spec):
    //   Opacity-08 = hover      (md.sys.state.hover.state-layer-opacity)
    //   Opacity-10 = focus / pressed
    //   Opacity-12 = disabled container (md.sys.state.disabled.container-opacity)
    //   Opacity-16 = drag
    //   Opacity-38 = disabled content, On-Surface only
    // ── Canonical M3 roles ───────────────────────────────────────────────────
    const roles = [
        ["Primary",                "ref/palette/primary/40",           "ref/palette/primary/80"],
        ["On-Primary",             "ref/palette/primary/100",          "ref/palette/primary/20"],
        ["On-Primary-Container",   "ref/palette/primary/10",           "ref/palette/primary/90"],
        ["Secondary",              "ref/palette/secondary/40",         "ref/palette/secondary/80"],
        ["On-Secondary",           "ref/palette/secondary/100",        "ref/palette/secondary/20"],
        ["On-Secondary-Container", "ref/palette/secondary/10",         "ref/palette/secondary/90"],
        ["Tertiary",               "ref/palette/tertiary/40",          "ref/palette/tertiary/80"],
        ["On-Tertiary",            "ref/palette/tertiary/100",         "ref/palette/tertiary/20"],
        ["On-Tertiary-Container",  "ref/palette/tertiary/10",          "ref/palette/tertiary/90"],
        ["Error",                  "ref/palette/error/40",             "ref/palette/error/80"],
        ["On-Error",               "ref/palette/error/100",            "ref/palette/error/20"],
        ["On-Error-Container",     "ref/palette/error/10",             "ref/palette/error/90"],
        ["On-Surface",             "ref/palette/neutral/10",           "ref/palette/neutral/90"],
        ["On-Surface-Variant",     "ref/palette/neutral-variant/30",   "ref/palette/neutral-variant/80"],
        ["Inverse-Surface",        "ref/palette/neutral/20",           "ref/palette/neutral/90"],
        ["Inverse-Primary",        "ref/palette/primary/80",           "ref/palette/primary/40"],
        ["Surface-Tint",           "ref/palette/primary/40",           "ref/palette/primary/80"],
        // ── Extended semantic roles -- only if palette was generated ───────────
        // Success (hover/focus/pressed state layers on success-colored components)
        ...(findVariable("ref/palette/success/40", refCol) ? [
            ["Success",              "ref/palette/success/40",  "ref/palette/success/80"],
            ["On-Success",           "ref/palette/success/100", "ref/palette/success/20"],
            ["Success-Container",    "ref/palette/success/90",  "ref/palette/success/30"],
            ["On-Success-Container", "ref/palette/success/10",  "ref/palette/success/90"],
        ] : []),
        // Warning
        ...(findVariable("ref/palette/warning/40", refCol) ? [
            ["Warning",              "ref/palette/warning/40",  "ref/palette/warning/80"],
            ["On-Warning",           "ref/palette/warning/100", "ref/palette/warning/20"],
            ["Warning-Container",    "ref/palette/warning/90",  "ref/palette/warning/30"],
            ["On-Warning-Container", "ref/palette/warning/10",  "ref/palette/warning/90"],
        ] : []),
        // Positive -- aliases success palette if no independent positive palette
        ...(findVariable("ref/palette/positive/40", refCol) ? [
            ["Positive",              "ref/palette/positive/40",  "ref/palette/positive/80"],
            ["On-Positive",           "ref/palette/positive/100", "ref/palette/positive/20"],
            ["Positive-Container",    "ref/palette/positive/90",  "ref/palette/positive/30"],
            ["On-Positive-Container", "ref/palette/positive/10",  "ref/palette/positive/90"],
        ] : (findVariable("ref/palette/success/40", refCol) ? [
            ["Positive",              "ref/palette/success/40",  "ref/palette/success/80"],
            ["On-Positive",           "ref/palette/success/100", "ref/palette/success/20"],
            ["Positive-Container",    "ref/palette/success/90",  "ref/palette/success/30"],
            ["On-Positive-Container", "ref/palette/success/10",  "ref/palette/success/90"],
        ] : [])),
        // Negative -- aliases error palette
        ["Negative",              "ref/palette/error/40",  "ref/palette/error/80"],
        ["On-Negative",           "ref/palette/error/100", "ref/palette/error/20"],
        ["Negative-Container",    "ref/palette/error/10",  "ref/palette/error/90"],
        ["On-Negative-Container", "ref/palette/error/10",  "ref/palette/error/90"],
    ];
    // Custom colors -- detect any ref/palette/* beyond standard set and add state tokens.
    // Uses the already-invalidated var cache -- no extra getLocalVariables() call.
    const knownPalettes = new Set(["primary","secondary","tertiary","error","neutral",
        "neutral-variant","success","warning","positive","negative"]);
    for (const v of figma.variables.getLocalVariables()) {
        if (!v.name) continue;
        const m = v.name.match(/^ref\/palette\/([^/]+)\/40$/);
        if (!m || knownPalettes.has(m[1])) continue;
        const paletteName = m[1];
        const lightRef40 = `ref/palette/${paletteName}/40`;
        if (!findVariable(lightRef40, refCol) && !findVariable(lightRef40)) continue;
        const Title = paletteName.charAt(0).toUpperCase() + paletteName.slice(1);
        roles.push(
            [Title,                   `ref/palette/${paletteName}/40`,  `ref/palette/${paletteName}/80`],
            [`On-${Title}`,           `ref/palette/${paletteName}/100`, `ref/palette/${paletteName}/20`],
            [`${Title}-Container`,    `ref/palette/${paletteName}/90`,  `ref/palette/${paletteName}/30`],
            [`On-${Title}-Container`, `ref/palette/${paletteName}/10`,  `ref/palette/${paletteName}/90`]
        );
    };
    const opacityMap = [
        ["Opacity-08", 0.08, "ref/opacity/08"],  // hover
        ["Opacity-10", 0.10, "ref/opacity/10"],  // focus / pressed
        ["Opacity-16", 0.16, "ref/opacity/16"],  // drag
        // Opacity-12 (disabled container) is NOT in state layer tokens.
        // It is handled by sys/state/disabled/container-opacity FLOAT in M3 Kit.
    ];

    function getRGBFromVar(v) {
        if (!v) return null;
        for (const modeId of Object.keys(v.valuesByMode)) {
            const val = v.valuesByMode[modeId];
            if (val && typeof val === "object" && "r" in val && "g" in val && "b" in val)
                return { r: val.r, g: val.g, b: val.b };
        }
        return null;
    }

    let count = 0;
    for (const [roleName, lightRef, darkRef] of roles) {
        const lightVar = findVariable(lightRef, refCol) || findVariable(lightRef);
        const darkVar  = findVariable(darkRef,  refCol) || findVariable(darkRef) || lightVar;
        const lightRGB = getRGBFromVar(lightVar) || { r: 0, g: 0, b: 0 };
        const darkRGB  = getRGBFromVar(darkVar)  || lightRGB;
        const flutterRole = roleName.split("-")
            .map((p, i) => i === 0 ? p.toLowerCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
            .join("");

        for (const [suffix, alpha, refOpacityName] of opacityMap) {
            const variable = getOrCreateVariable(`sys/state/${roleName}/${suffix}`, colorCol, "COLOR");
            variable.setValueForMode(lightModeId, { r: lightRGB.r, g: lightRGB.g, b: lightRGB.b, a: alpha });
            variable.setValueForMode(darkModeId,  { r: darkRGB.r,  g: darkRGB.g,  b: darkRGB.b,  a: alpha });
            setCodeSyntax(variable, undefined, `sys/state/${roleName}/${suffix}`,
                `Theme.of(context).colorScheme.${flutterRole}.withValues(alpha: ${alpha.toFixed(2)}) /* ${refOpacityName} */`);
            try {
                variable.description = "Baked color + opacity -- bound to state layer node fills directly. " +
                    "Only the fill is affected, not children (text/icons). " +
                    "Opacity " + (alpha * 100) + "% (" + refOpacityName + "). " +
                    "If brand color changes, run Generate Colors to update. " +
                    "Flutter: Theme.of(context).colorScheme." + flutterRole + ".withValues(alpha: " + alpha.toFixed(2) + ")";
            } catch (_) {}
            count += 1;
        }
    }

    // ── On-Surface/Opacity-38 -- disabled content only ─────────────────────────
    const onSurfLightVar = findVariable("ref/palette/neutral/10", refCol) || findVariable("ref/palette/neutral/10");
    const onSurfDarkVar  = findVariable("ref/palette/neutral/90", refCol) || findVariable("ref/palette/neutral/90") || onSurfLightVar;
    const onSurfLightRGB = getRGBFromVar(onSurfLightVar) || { r: 0, g: 0, b: 0 };
    const onSurfDarkRGB  = getRGBFromVar(onSurfDarkVar)  || onSurfLightRGB;

    // Opacity-12 -- disabled container fill (On-Surface only)
    // Not in the opacityMap loop (which applies to all roles) because only
    // On-Surface is used for disabled containers per M3 spec.
    const opac12Var = getOrCreateVariable("sys/state/On-Surface/Opacity-12", colorCol, "COLOR");
    opac12Var.setValueForMode(lightModeId, { r: onSurfLightRGB.r, g: onSurfLightRGB.g, b: onSurfLightRGB.b, a: 0.12 });
    opac12Var.setValueForMode(darkModeId,  { r: onSurfDarkRGB.r,  g: onSurfDarkRGB.g,  b: onSurfDarkRGB.b,  a: 0.12 });
    setCodeSyntax(opac12Var, undefined, "sys/state/On-Surface/Opacity-12",
        "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12) /* ref/opacity/12 */");
    try {
        opac12Var.description = "Baked color + opacity (12%) for disabled container fills. " +
            "Only On-Surface role needs this -- all disabled containers use on-surface @ 12% per M3 spec. " +
            "See also: sys/state/disabled/container-opacity FLOAT in M3 Kit for node-level binding. " +
            "If brand color changes, run Generate Colors to update. " +
            "Flutter: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)";
    } catch (_) {}
    count += 1;

    // Opacity-38 -- disabled content only
    const opac38Var = getOrCreateVariable("sys/state/On-Surface/Opacity-38", colorCol, "COLOR");
    opac38Var.setValueForMode(lightModeId, { r: onSurfLightRGB.r, g: onSurfLightRGB.g, b: onSurfLightRGB.b, a: 0.38 });
    opac38Var.setValueForMode(darkModeId,  { r: onSurfDarkRGB.r,  g: onSurfDarkRGB.g,  b: onSurfDarkRGB.b,  a: 0.38 });
    setCodeSyntax(opac38Var, undefined, "sys/state/On-Surface/Opacity-38",
        "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.38) /* ref/opacity/38 */");
    try {
        opac38Var.description = "Baked color + opacity (38%) for disabled content fills. " +
            "Bound to node fills directly -- children unaffected. " +
            "If brand color changes, run Generate Colors to update. " +
            "Flutter: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.38)";
    } catch (_) {}
    count += 1;

    return count;
}

/**
 * findKitShapeCollection
 * ----------------------
 * Returns the M3 kit Shape collection -- preferring "M3 Kit" (consolidated)
 * then falling back to the original "Shape" collection.
 * Excludes plugin-created collections.
 */
function findKitShapeCollection() {
    const allCols = figma.variables.getLocalVariableCollections();
    // "M3 Kit" is the consolidated collection -- check it first
    const m3Kit = allCols.find(c => c.name === "M3 Kit");
    if (m3Kit) return m3Kit;
    return allCols.find(c =>
        c.name === "Shape" ||
        c.name === "M3/Shape" ||
        c.name === "Material 3/Shape" ||
        (c.name.toLowerCase() === "shape" &&
         c.name !== "M3 Shape" && c.name !== "M3 Sys" && c.name !== "M3 Kit")
    ) || null;
}

/**
 * findKitTypescaleCollection
 * --------------------------
 * Returns the M3 kit Typescale collection -- preferring "M3 Kit" (consolidated)
 * then falling back to the original "Typescale" / "sys type" collections.
 */
function findKitTypescaleCollection() {
    const allCols = figma.variables.getLocalVariableCollections();
    const m3Kit = allCols.find(c => c.name === "M3 Kit");
    if (m3Kit) return m3Kit;
    return allCols.find(c =>
        c.name === "Typescale" ||
        c.name === "sys type"  ||
        c.name === "M3/Typescale" ||
        c.name === "Material 3/Typescale" ||
        (c.name.toLowerCase().includes("typescale") && c.name !== "M3 Typescale")
    ) || null;
}

/**
 * findKitFontThemeCollection
 * --------------------------
 * Returns the existing M3 kit Font theme variable collection, or null.
 */
function findKitFontThemeCollection() {
    const allCols = figma.variables.getLocalVariableCollections();
    const m3Kit = allCols.find(c => c.name === "M3 Kit");
    if (m3Kit) return m3Kit;
    return allCols.find(c =>
        c.name === "Font theme" ||
        c.name === "Font Theme" ||
        c.name === "M3/Font theme" ||
        c.name.toLowerCase().includes("font theme")
    ) || null;
}

/**
 * getSysCollection
 * ----------------
 * Returns "M3 Kit" -- the single collection for all non-color tokens.
 * Raw kit primitives (Shape/Corner/*, Typescale/Static/*, Font theme/Static/*)
 * live here alongside sys/* aliases that reference them.
 * Also accepts legacy "M3 Sys" via getCollection fallback for older files.
 */
function getSysCollection() {
    // M3 Kit is the single collection for all non-color tokens:
    // raw kit primitives (Shape/Corner/*, Static/*/Size etc.) + sys/* aliases.
    return getOrCreateCollection("M3 Kit");
}

/**
 * findSysElevationVar / findSysShapeVar
 * --------------------------------------
 * Look up a sys/elevation/* or sys/shape/* variable, checking both the
 * new "M3 Sys" collection and the legacy separate collections so old files
 * keep working after the consolidation.
 */
function findSysVar(name) {
    // findVariable with no collection arg already searches everywhere -- use it.
    return findVariable(name);
}

/**
 * createRefOpacityTokens
 * ----------------------
 * Adds ref/opacity/* FLOAT primitives to Ref Tokens.
 * These are the M3 spec opacity values used by state-layer tokens.
 * State COLOR tokens still carry the alpha baked in (Figma limitation),
 * but their Flutter code syntax references these ref names for traceability.
 */
function createRefOpacityTokens(refCol, modeId) {
    const opacities = [
        ["ref/opacity/08", 0.08],  // hover
        ["ref/opacity/10", 0.10],  // focus / pressed
        ["ref/opacity/12", 0.12],  // disabled container
        ["ref/opacity/16", 0.16],  // drag
        ["ref/opacity/38", 0.38],  // disabled content
    ];
    let count = 0;
    for (const [name, value] of opacities) {
        const v = getOrCreateVariable(name, refCol, "FLOAT");
        v.setValueForMode(modeId, value);
        setCodeSyntax(v, String(value), name, String(value));
        count++;
    }
    return count;
}

/**
 * createSysShapeTokens
 * --------------------
 * Creates sys/shape/corner/* FLOAT variables in M3 Kit, each aliasing the
 * corresponding Corner/* variable in the same collection.
 *
 *   Corner/Medium = 12                 (raw, designer edits)
 *   sys/shape/corner/medium            (semantic, Flutter dev + MCP uses this)
 *     Flutter: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))
 */
function createSysShapeTokens(shapeCol) {
    const [modeId] = ensureModes(shapeCol, ["Value"]);
    const sysShapeMap = [
        ["sys/shape/corner/none",                  "Corner/None",                  0,    "const RoundedRectangleBorder()"],
        ["sys/shape/corner/extra-small",           "Corner/Extra-small",           4,    "RoundedRectangleBorder(borderRadius: BorderRadius.circular(4))"],
        ["sys/shape/corner/small",                 "Corner/Small",                 8,    "RoundedRectangleBorder(borderRadius: BorderRadius.circular(8))"],
        ["sys/shape/corner/medium",                "Corner/Medium",                12,   "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["sys/shape/corner/large",                 "Corner/Large",                 16,   "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["sys/shape/corner/extra-large",           "Corner/Extra-large",           28,   "RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))"],
        ["sys/shape/corner/full",                  "Corner/Full",                  1000, "const StadiumBorder()"],
        ["sys/shape/corner/large-increased",       "Corner/Large-increased",       20,   "RoundedRectangleBorder(borderRadius: BorderRadius.circular(20))"],
        ["sys/shape/corner/extra-large-increased", "Corner/Extra-large-increased", 32,   "RoundedRectangleBorder(borderRadius: BorderRadius.circular(32))"],
        ["sys/shape/corner/extra-extra-large",     "Corner/Extra-extra-large",     48,   "RoundedRectangleBorder(borderRadius: BorderRadius.circular(48))"],
    ];
    let count = 0;
    for (const [sysName, kitName, specValue, flutterSyntax] of sysShapeMap) {
        const kitVar = findVariable(kitName, shapeCol) || findVariable(kitName);
        const sysVar = getOrCreateVariable(sysName, shapeCol, "FLOAT");
        if (kitVar && kitVar.id !== sysVar.id) {
            try { sysVar.setValueForMode(modeId, aliasOf(kitVar)); } catch (_) {
                sysVar.setValueForMode(modeId, specValue);
            }
        } else {
            sysVar.setValueForMode(modeId, specValue);
        }
        setCodeSyntax(sysVar, sysName, sysName, flutterSyntax);
        count++;
    }
    return count;
}

/**
 * createRefTypefaceTokens
 * -----------------------
 * No-op: ref/typeface/* layer removed.
 * sys/typescale/* now aliases M3 Kit (Font theme) directly -- no ref hop needed.
 * Font family and weight have no fan-out (each ref var used by exactly one sys role),
 * so a ref layer adds complexity with no benefit -- same reasoning as ref/shape removal.
 */
function createRefTypefaceTokens(refCol, modeId) {
    // Intentionally empty -- ref/typeface/* tokens are no longer created.
    // Any existing ref/typeface/* vars in the file are harmless legacy.
    return 0;
}

/**
 * createSysTypescaleTokens
 * ------------------------
 * Creates sys/typescale/* FLOAT + STRING variables inside the existing kit
 * Typescale collection (or "M3 Typescale" as fallback).
 *
 * Three-tier chain for sizes:
 *   sys/typescale/display-large/size -> Typescale/Static/Display Large/Size (raw 57)
 *
 * Three-tier chain for font/weight:
 *   sys/typescale/display-large/font -> ref/typeface/brand -> Font theme/Static/Font/Brand
 *
 * All 15 M3 roles x 5 props = 75 sys tokens.
 * Props: size (FLOAT), line-height (FLOAT), tracking (FLOAT),
 *        font (STRING alias ref/typeface/brand), weight (STRING alias ref/typeface/weight-*)
 */
function createSysTypescaleTokens(typescaleCol, refCol) {
    const [modeId] = ensureModes(typescaleCol, ["Value"]);

    const scales = [
        // [kebab,             titleCase,          emphasizedWeight]
        ["display-large",   "Display Large",   false],
        ["display-medium",  "Display Medium",  false],
        ["display-small",   "Display Small",   false],
        ["headline-large",  "Headline Large",  false],
        ["headline-medium", "Headline Medium", false],
        ["headline-small",  "Headline Small",  false],
        ["title-large",     "Title Large",     false],
        ["title-medium",    "Title Medium",    true ],  // medium weight
        ["title-small",     "Title Small",     true ],
        ["label-large",     "Label Large",     true ],
        ["label-medium",    "Label Medium",    true ],
        ["label-small",     "Label Small",     true ],
        ["body-large",      "Body Large",      false],
        ["body-medium",     "Body Medium",     false],
        ["body-small",      "Body Small",      false],
    ];

    // Font/weight vars come directly from M3 Kit (Font theme collection).
    // No ref/typeface/* intermediary -- M3 Kit is the source of truth.
    const fontThemeForSys = findKitFontThemeCollection();
    function findFontVar(kitName) {
        return fontThemeForSys ? findVariable(kitName, fontThemeForSys) || findVariable(kitName) : findVariable(kitName);
    }
    const kitBrand   = findFontVar("Static/Font/Brand");
    const kitRegular = findFontVar("Static/Weight/Regular");
    const kitMedium  = findFontVar("Static/Weight/Medium");

    let count = 0;
    for (const [kebab, titleCase, useMediumWeight] of scales) {
        const camel = kebab.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

        // ── FLOAT props: alias Static/* in M3 Kit with Flutter code syntax ────
        // Two layers, one collection:
        //   Static/Display Large/Size = 57   (designer edits)
        //   sys/typescale/display-large/size  (dev + MCP: textTheme.displayLarge?.fontSize)
        const floatPropDefs = [
            ["size",        `Static/${titleCase}/Size`,        "fontSize"],
            ["line-height", `Static/${titleCase}/Line Height`, "height"],
            ["tracking",    `Static/${titleCase}/Tracking`,    "letterSpacing"],
        ];
        const kitTypescaleKitCol = findKitTypescaleCollection();
        for (const [prop, kitName, flutterProp] of floatPropDefs) {
            const sysName = `sys/typescale/${kebab}/${prop}`;
            const kitVar  = (kitTypescaleKitCol ? findVariable(kitName, kitTypescaleKitCol) : null)
                         || findVariable(kitName);
            const sysVar  = getOrCreateVariable(sysName, typescaleCol, "FLOAT");
            if (kitVar && kitVar.id !== sysVar.id) {
                try { sysVar.setValueForMode(modeId, aliasOf(kitVar)); } catch (_) {}
            }
            setCodeSyntax(sysVar, sysName, sysName,
                `Theme.of(context).textTheme.${camel}?.${flutterProp}`);
            count++;
        }

        // ── STRING props: alias M3 Kit (Font theme) directly ─────────────────
        const fontVar   = kitBrand;
        const weightVar = useMediumWeight ? kitMedium : kitRegular;

        const fontSysVar = getOrCreateVariable(`sys/typescale/${kebab}/font`, typescaleCol, "STRING");
        if (fontVar) {
            try { fontSysVar.setValueForMode(modeId, aliasOf(fontVar)); } catch (_) {}
        }
        setCodeSyntax(fontSysVar, `sys/typescale/${kebab}/font`, `sys/typescale/${kebab}/font`,
            `Theme.of(context).textTheme.${camel}?.fontFamily`);
        count++;

        const weightSysVar = getOrCreateVariable(`sys/typescale/${kebab}/weight`, typescaleCol, "STRING");
        if (weightVar) {
            try { weightSysVar.setValueForMode(modeId, aliasOf(weightVar)); } catch (_) {}
        }
        setCodeSyntax(weightSysVar, `sys/typescale/${kebab}/weight`, `sys/typescale/${kebab}/weight`,
            `Theme.of(context).textTheme.${camel}?.fontWeight`);
        count++;

        // weight-prominent: md.sys.typescale.*.weight-prominent
        // Always medium weight per M3 spec -- used for emphasized/active states.
        // Flutter: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500)
        const weightPromVar = getOrCreateVariable(`sys/typescale/${kebab}/weight-prominent`, typescaleCol, "STRING");
        if (kitMedium) {
            try { weightPromVar.setValueForMode(modeId, aliasOf(kitMedium)); } catch (_) {}
        }
        setCodeSyntax(weightPromVar,
            `sys/typescale/${kebab}/weight-prominent`,
            `sys/typescale/${kebab}/weight-prominent`,
            `Theme.of(context).textTheme.${camel}?.copyWith(fontWeight: FontWeight.w500).fontWeight`);
        count++;
    }
    return count;
}

function createFloatScale(collectionName, values, syntaxPrefix) {
    const collection = getOrCreateCollection(collectionName);
    const [modeId] = ensureModes(collection, ["Value"]);
    let count = 0;
    for (const [name, value] of values) {
        const variable = getOrCreateVariable(name, collection, "FLOAT");
        variable.setValueForMode(modeId, value);
        if (syntaxPrefix)
            setCodeSyntax(variable, `${syntaxPrefix}${value}`);
        count += 1;
    }
    return count;
}
function createStringScale(collectionName, values) {
    const collection = getOrCreateCollection(collectionName);
    const [modeId] = ensureModes(collection, ["Value"]);
    let count = 0;
    for (const [name, value] of values) {
        const variable = getOrCreateVariable(name, collection, "STRING");
        variable.setValueForMode(modeId, value);
        count += 1;
    }
    return count;
}
function createComponentShapeTokens(componentCol, shapeCol) {
    if (!shapeCol) return 0;
    const [modeId] = ensureModes(componentCol, ["Value"]);
    // M3 shape tokens per component -- corner radius in dp
    // Reference: https://m3.material.io/styles/shape/shape-scale-tokens
    // Source lookup order: Corner/* in M3 Kit (canonical) -> sys/shape/corner/* (legacy)
    const shapeTokens = [
        // [comp-token-name,  Corner/* or sys/shape/* source,  Flutter code syntax]
        // Badges -- full pill
        ["comp/badge/container-shape",                    "sys/shape/corner/full",        "const BorderRadius.all(Radius.circular(double.infinity))"],
        // Buttons -- round (full pill) and square (medium 12dp) variants
        ["comp/button/elevated/round/container-shape",    "sys/shape/corner/full",        "const StadiumBorder()"],
        ["comp/button/elevated/square/container-shape",   "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/button/filled/round/container-shape",      "sys/shape/corner/full",        "const StadiumBorder()"],
        ["comp/button/filled/square/container-shape",     "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/button/outlined/round/container-shape",    "sys/shape/corner/full",        "const StadiumBorder()"],
        ["comp/button/outlined/square/container-shape",   "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/button/text/round/container-shape",        "sys/shape/corner/full",        "const StadiumBorder()"],
        ["comp/button/text/square/container-shape",       "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/button/tonal/round/container-shape",       "sys/shape/corner/full",        "const StadiumBorder()"],
        ["comp/button/tonal/square/container-shape",      "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        // Toggle buttons -- round and square
        ["comp/toggle-button/elevated/round/container-shape",  "sys/shape/corner/full",   "const StadiumBorder()"],
        ["comp/toggle-button/elevated/square/container-shape", "sys/shape/corner/medium", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/toggle-button/filled/round/container-shape",    "sys/shape/corner/full",   "const StadiumBorder()"],
        ["comp/toggle-button/filled/square/container-shape",   "sys/shape/corner/medium", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/toggle-button/outlined/round/container-shape",  "sys/shape/corner/full",   "const StadiumBorder()"],
        ["comp/toggle-button/outlined/square/container-shape", "sys/shape/corner/medium", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/toggle-button/tonal/round/container-shape",     "sys/shape/corner/full",   "const StadiumBorder()"],
        ["comp/toggle-button/tonal/square/container-shape",    "sys/shape/corner/medium", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        // Cards -- medium (12)
        ["comp/card/elevated/container-shape",            "sys/shape/corner/medium",      "Theme.of(context).cardTheme.shape ?? RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/card/filled/container-shape",              "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/card/outlined/container-shape",            "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        // Carousel -- medium (16 large)
        // Checkbox -- none (square)
        ["comp/checkbox/container-shape",                 "sys/shape/corner/none",        "const RoundedRectangleBorder()"],
        // Chips -- small (8)
        ["comp/chip/assist/container-shape",              "sys/shape/corner/small",       "const StadiumBorder()"],
        ["comp/chip/filter/container-shape",              "sys/shape/corner/small",       "const StadiumBorder()"],
        ["comp/chip/input/container-shape",               "sys/shape/corner/small",       "const StadiumBorder()"],
        ["comp/chip/suggestion/container-shape",          "sys/shape/corner/small",       "const StadiumBorder()"],
        // Date picker -- extra-large (28)
        // Dialog -- extra-large (28)
        ["comp/dialog/container-shape",                   "sys/shape/corner/extra-large", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))"],
        // FABs
        ["comp/fab/primary-container/container-shape",              "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["comp/fab/secondary-container/container-shape",            "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["comp/fab/tertiary-container/container-shape",             "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["comp/fab/primary/container-shape",      "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["comp/fab/secondary/container-shape",    "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["comp/fab/tertiary/container-shape",     "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))"],
        ["comp/fab/small/container-shape",                "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/fab/large/container-shape",                "sys/shape/corner/extra-large", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))"],
        ["comp/fab/extended/container-shape",             "sys/shape/corner/full",        "const StadiumBorder()"],
        // Menu -- extra-small (4)
        // Navigation bar -- none (0)
        ["comp/navigation-bar/container-shape",           "sys/shape/corner/none",        "const RoundedRectangleBorder()"],
        // Navigation drawer -- large (16) on the right side
        ["comp/navigation-drawer/container-shape",        "sys/shape/corner/large",       "RoundedRectangleBorder(borderRadius: BorderRadius.only(topRight: Radius.circular(16), bottomRight: Radius.circular(16)))"],
        // Navigation rail -- none
        ["comp/navigation-rail/container-shape",          "sys/shape/corner/none",        "const RoundedRectangleBorder()"],
        // Navigation rail indicator -- full
        ["comp/navigation-rail/indicator-shape",          "sys/shape/corner/full",        "const StadiumBorder()"],
        // Navigation bar indicator -- full
        ["comp/navigation-bar/indicator-shape",           "sys/shape/corner/full",        "const StadiumBorder()"],
        // Search -- full
        ["comp/search/container-shape",                   "sys/shape/corner/full",        "const StadiumBorder()"],
        // Search (docked view) -- extra-large top
        ["comp/search/view-shape",                        "sys/shape/corner/extra-large", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))"],
        // Segmented button -- full
        ["comp/segmented-button/container-shape",         "sys/shape/corner/full",        "const StadiumBorder()"],
        // Sheets -- extra-large top
        // Slider -- full (thumb)
        ["comp/slider/handle-shape",                      "sys/shape/corner/full",        "const CircleBorder()"],
        // Snackbar -- extra-small (4)
        ["comp/snackbar/container-shape",                 "sys/shape/corner/extra-small", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(4))"],
        // Switch -- full (track)
        ["comp/switch/track-shape",                       "sys/shape/corner/full",        "const StadiumBorder()"],
        // Text field -- extra-small top (4 top corners)
        ["comp/text-field/outlined/container-shape",      "sys/shape/corner/extra-small", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(4))"],
        ["comp/text-field/filled/container-shape",        "sys/shape/corner/extra-small", "RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(4)))"],
        ["comp/tooltip/rich/container-shape",             "sys/shape/corner/medium",      "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))"],
        ["comp/search/view/container-shape",              "sys/shape/corner/extra-large", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))"],
        // Time picker -- extra-large (28)
        // Tooltip -- extra-small (4)
        ["comp/tooltip/container-shape",                  "sys/shape/corner/extra-small", "RoundedRectangleBorder(borderRadius: BorderRadius.circular(4))"],
        // Top app bar -- none
        // Progress indicators -- full (circular), none (linear)
        ["comp/progress-indicator/circular/indicator-shape", "sys/shape/corner/full",     "const CircleBorder()"],
    ];
    // M3 spec fallback values -- used when sys/shape/corner/* not yet generated
    const shapeFallbacks = {
        "sys/shape/corner/none":                  0,
        "sys/shape/corner/extra-small":           4,
        "sys/shape/corner/small":                 8,
        "sys/shape/corner/medium":                12,
        "sys/shape/corner/large":                 16,
        "sys/shape/corner/large-increased":       20,
        "sys/shape/corner/extra-large":           28,
        "sys/shape/corner/extra-large-increased": 32,
        "sys/shape/corner/extra-extra-large":     48,
        "sys/shape/corner/full":                  1000,
    };

    let count = 0;
    for (const [name, source, flutterSyntax] of shapeTokens) {
        // Look in M3 Kit (shapeCol) first -- sys/shape/corner/* lives there after Generate.
        // Fall back to global search, then to M3 spec value if not found yet.
        const sourceVar = findVariable(source, shapeCol) || findVariable(source);
        const variable = getOrCreateVariable(name, componentCol, "FLOAT");
        if (sourceVar) {
            try { variable.setValueForMode(modeId, aliasOf(sourceVar)); } catch (_) {
                variable.setValueForMode(modeId, shapeFallbacks[source] || 0);
            }
        } else {
            // Source not found -- use M3 spec fallback value so token is not 0
            variable.setValueForMode(modeId, shapeFallbacks[source] || 0);
        }
        setCodeSyntax(variable, name, name, flutterSyntax);
        count += 1;
    }
    return count;
}

function createComponentTokens(componentCol, colorCol) {
    const [modeId] = ensureModes(componentCol, ["Value"]);
    // Each entry: [token-name, source-sys-variable, flutter-code-syntax]
    // Alphabetical order. One entry per unique token -- no duplicates.
    const tokens = [
        // ── App bar -- bottom ──────────────────────────────────────────────────
        // ── App bar -- top ─────────────────────────────────────────────────────
        // ── Badge ─────────────────────────────────────────────────────────────
        ["comp/badge/container-color",                                "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/badge/small-badge-color",                              "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/badge/label-color",                                    "sys/color/on-error",                       "Theme.of(context).colorScheme.onError"],
        // ── Bottom sheet ──────────────────────────────────────────────────────
        // ── Button -- elevated ─────────────────────────────────────────────────
        ["comp/button/elevated/container-color",                      "sys/color/surface-container-low",          "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["comp/button/elevated/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/button/elevated/disabled-label-color",                 "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/elevated/focus-state-layer-color",              "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/button/elevated/hover-state-layer-color",              "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/button/elevated/disabled-icon-color",                  "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/elevated/icon-color",                            "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/elevated/label-color",                          "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/elevated/pressed-state-layer-color",            "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        // ── Button -- filled ───────────────────────────────────────────────────
        ["comp/button/filled/container-color",                        "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/button/filled/disabled-icon-color",                    "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/filled/disabled-label-color",                   "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/filled/focus-state-layer-color",                "sys/state/On-Primary/Opacity-10",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/button/filled/hover-state-layer-color",                "sys/state/On-Primary/Opacity-08",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/button/filled/icon-color",                             "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/button/filled/label-color",                            "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/button/filled/pressed-state-layer-color",              "sys/state/On-Primary/Opacity-10",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        // ── Button -- outlined ─────────────────────────────────────────────────
        ["comp/button/outlined/container-color", "sys/color/surface", "Theme.of(context).colorScheme.surface"],
        ["comp/button/outlined/disabled-label-color",                 "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/outlined/disabled-outline-color",               "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/button/outlined/focus-state-layer-color",              "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/button/outlined/hover-state-layer-color",              "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/button/outlined/disabled-icon-color",                  "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/outlined/icon-color",                           "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/outlined/label-color",                          "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/outlined/outline-color",                        "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/button/outlined/pressed-state-layer-color",            "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        // ── Button -- text ─────────────────────────────────────────────────────
        ["comp/button/text/disabled-label-color",                     "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/text/focus-state-layer-color",                  "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/button/text/hover-state-layer-color",                  "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/button/text/disabled-icon-color",                      "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/text/icon-color",                               "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/text/label-color",                              "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/button/text/pressed-state-layer-color",                "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        // ── Button -- tonal ────────────────────────────────────────────────────
        ["comp/button/tonal/container-color",                         "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/button/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/button/tonal/disabled-label-color",                    "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/tonal/focus-state-layer-color",                 "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/button/tonal/hover-state-layer-color",                 "sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/button/tonal/disabled-icon-color",                     "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/button/tonal/icon-color",                              "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/button/tonal/label-color",                             "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/button/tonal/pressed-state-layer-color",               "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        // ── Toggle button -- elevated ─────────────────────────────────────────
        ["comp/toggle-button/elevated/container-color",               "sys/color/surface-container-low",              "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["comp/toggle-button/elevated/disabled-container-color",      "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/toggle-button/elevated/disabled-icon-color",           "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/elevated/disabled-label-color",          "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/elevated/focus-state-layer-color",       "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/toggle-button/elevated/hover-state-layer-color",       "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/toggle-button/elevated/icon-color",                    "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/elevated/label-color",                   "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/elevated/pressed-state-layer-color",     "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
                ["comp/toggle-button/elevated/selected-focus-state-layer-color",  "sys/state/On-Primary/Opacity-10",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/toggle-button/elevated/selected-hover-state-layer-color",  "sys/state/On-Primary/Opacity-08",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/toggle-button/elevated/selected-pressed-state-layer-color","sys/state/On-Primary/Opacity-10",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/toggle-button/elevated/selected-container-color",      "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/toggle-button/elevated/selected-icon-color",           "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/toggle-button/elevated/selected-label-color",          "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        // ── Toggle button -- filled ───────────────────────────────────────────
        ["comp/toggle-button/filled/container-color",                 "sys/color/surface-container-low",              "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["comp/toggle-button/filled/disabled-container-color",        "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/toggle-button/filled/disabled-icon-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/filled/disabled-label-color",            "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/filled/focus-state-layer-color",         "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/toggle-button/filled/hover-state-layer-color",         "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/toggle-button/filled/icon-color",                      "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/filled/label-color",                     "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/filled/pressed-state-layer-color",       "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
                ["comp/toggle-button/filled/selected-focus-state-layer-color",  "sys/state/On-Primary/Opacity-10",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/toggle-button/filled/selected-hover-state-layer-color",  "sys/state/On-Primary/Opacity-08",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/toggle-button/filled/selected-pressed-state-layer-color","sys/state/On-Primary/Opacity-10",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/toggle-button/filled/selected-container-color",        "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/toggle-button/filled/selected-icon-color",             "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/toggle-button/filled/selected-label-color",            "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        // ── Toggle button -- outlined ─────────────────────────────────────────
        ["comp/toggle-button/outlined/container-color",               "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/toggle-button/outlined/disabled-icon-color",           "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/outlined/disabled-label-color",          "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/outlined/disabled-outline-color",        "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/toggle-button/outlined/focus-state-layer-color",       "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/toggle-button/outlined/hover-state-layer-color",       "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/toggle-button/outlined/icon-color",                    "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/outlined/label-color",                   "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/outlined/outline-color",                 "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/toggle-button/outlined/pressed-state-layer-color",     "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
                ["comp/toggle-button/outlined/selected-focus-state-layer-color",  "sys/state/On-Primary/Opacity-10",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/toggle-button/outlined/selected-hover-state-layer-color",  "sys/state/On-Primary/Opacity-08",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/toggle-button/outlined/selected-pressed-state-layer-color","sys/state/On-Primary/Opacity-10",  "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/toggle-button/outlined/selected-container-color",      "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/toggle-button/outlined/selected-icon-color",           "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/toggle-button/outlined/selected-label-color",          "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        // ── Toggle button -- tonal ────────────────────────────────────────────
        ["comp/toggle-button/tonal/container-color",                  "sys/color/surface-container-low",              "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["comp/toggle-button/tonal/disabled-container-color",         "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/toggle-button/tonal/disabled-icon-color",              "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/tonal/disabled-label-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/toggle-button/tonal/focus-state-layer-color",          "sys/state/On-Surface-Variant/Opacity-10",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/toggle-button/tonal/hover-state-layer-color",          "sys/state/On-Surface-Variant/Opacity-08",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.08)"],
        ["comp/toggle-button/tonal/icon-color",                       "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/toggle-button/tonal/label-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/toggle-button/tonal/pressed-state-layer-color",        "sys/state/On-Surface-Variant/Opacity-10",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
                ["comp/toggle-button/tonal/selected-focus-state-layer-color",  "sys/state/On-Secondary-Container/Opacity-10",  "Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/toggle-button/tonal/selected-hover-state-layer-color",  "sys/state/On-Secondary-Container/Opacity-08",  "Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/toggle-button/tonal/selected-pressed-state-layer-color","sys/state/On-Secondary-Container/Opacity-10",  "Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/toggle-button/tonal/selected-container-color",         "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/toggle-button/tonal/selected-icon-color",              "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/toggle-button/tonal/selected-label-color",             "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        // ── Card -- elevated ───────────────────────────────────────────────────
        ["comp/card/elevated/container-color",                        "sys/color/surface-container-low",          "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["comp/card/elevated/disabled-container-color",               "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/card/elevated/focus-state-layer-color",                "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/card/elevated/hover-state-layer-color",                "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        // ── Card -- filled ─────────────────────────────────────────────────────
        ["comp/card/filled/container-color",                          "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["comp/card/filled/focus-state-layer-color",                  "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/card/filled/hover-state-layer-color",                  "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        // ── Card -- outlined ───────────────────────────────────────────────────
        ["comp/card/outlined/container-color",                        "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/card/outlined/focus-state-layer-color",                "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/card/outlined/hover-state-layer-color",                "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/card/outlined/outline-color",                          "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        // ── Carousel ──────────────────────────────────────────────────────────
        // ── Checkbox ──────────────────────────────────────────────────────────
        ["comp/checkbox/disabled-selected-container-color",           "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/checkbox/disabled-unselected-outline-color",           "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/checkbox/error-container-color",                       "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/checkbox/error-hover-state-layer-color",               "sys/state/Error/Opacity-08",               "Theme.of(context).colorScheme.error.withValues(alpha: 0.08)"],
        ["comp/checkbox/focus-state-layer-color",                     "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/checkbox/hover-state-layer-color",                     "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/checkbox/selected-container-color",                    "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/checkbox/selected-focus-state-layer-color",            "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/checkbox/selected-hover-state-layer-color",            "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/checkbox/selected-icon-color",                         "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/checkbox/unselected-outline-color",                    "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Chip -- assist ─────────────────────────────────────────────────────
        ["comp/chip/assist/container-color",                          "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/chip/assist/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/assist/disabled-icon-color",                      "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/assist/disabled-label-color",                     "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/assist/disabled-outline-color",                   "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/assist/focus-state-layer-color",                  "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/assist/hover-state-layer-color",                  "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/chip/assist/icon-color",                               "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/assist/label-color",                              "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/assist/outline-color",                            "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        // ── Chip -- filter ─────────────────────────────────────────────────────
        ["comp/chip/filter/container-color",                          "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/chip/filter/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/filter/disabled-icon-color",                      "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/filter/disabled-label-color",                     "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/filter/focus-state-layer-color",                  "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/filter/hover-state-layer-color",                  "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/chip/filter/icon-color",                               "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/filter/label-color",                              "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/filter/outline-color",                            "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/chip/filter/selected-container-color",                 "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/chip/filter/selected-focus-state-layer-color",         "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/chip/filter/selected-hover-state-layer-color",         "sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/chip/filter/selected-icon-color",                      "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/chip/filter/selected-label-color",                     "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        // ── Chip -- input ──────────────────────────────────────────────────────
        ["comp/chip/input/container-color",                           "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/chip/input/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/input/disabled-icon-color",                       "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/input/disabled-label-color",                      "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/input/disabled-outline-color",                    "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/input/focus-state-layer-color",                   "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/input/hover-state-layer-color",                   "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/chip/input/icon-color",                                "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/input/label-color",                               "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/input/outline-color",                             "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/chip/input/trailing-icon-color",                       "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Chip -- suggestion ─────────────────────────────────────────────────
        ["comp/chip/suggestion/container-color",                      "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/chip/suggestion/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/suggestion/disabled-icon-color",                  "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/suggestion/disabled-label-color",                 "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/chip/suggestion/disabled-outline-color",               "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/suggestion/focus-state-layer-color",              "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/chip/suggestion/hover-state-layer-color",              "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/chip/suggestion/icon-color",                           "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/suggestion/label-color",                          "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/chip/suggestion/outline-color",                        "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        // ── Date picker ───────────────────────────────────────────────────────
        // ── Dialog ────────────────────────────────────────────────────────────
        ["comp/dialog/container-color",                               "sys/color/surface-container-high",         "Theme.of(context).colorScheme.surfaceContainerHigh"],
        ["comp/dialog/divider-color",                                 "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        ["comp/dialog/headline-color",                                "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/dialog/icon-color",                                    "sys/color/secondary",                      "Theme.of(context).colorScheme.secondary"],
        ["comp/dialog/scrim-color",                                   "sys/color/scrim",                          "Theme.of(context).colorScheme.scrim"],
        ["comp/dialog/supporting-text-color",                         "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Icon button -- filled ─────────────────────────────────────────────
        ["comp/icon-button/filled/container-color",                   "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/icon-button/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-button/filled/disabled-icon-color",               "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-button/filled/focus-state-layer-color",           "sys/state/On-Primary/Opacity-10",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/icon-button/filled/hover-state-layer-color",           "sys/state/On-Primary/Opacity-08",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/icon-button/filled/icon-color",                        "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/icon-button/filled/pressed-state-layer-color",         "sys/state/On-Primary/Opacity-10",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        // ── Icon button -- outlined ───────────────────────────────────────────
        ["comp/icon-button/outlined/selected-container-color",          "sys/color/inverse-surface",               "Theme.of(context).colorScheme.inverseSurface"],
        ["comp/icon-button/outlined/selected-icon-color",                 "sys/color/inverse-on-surface",            "Theme.of(context).colorScheme.onInverseSurface"],
        ["comp/icon-button/outlined/selected-focus-state-layer-color",    "sys/state/Inverse-Primary/Opacity-10",    "Theme.of(context).colorScheme.inversePrimary.withValues(alpha: 0.10)"],
        ["comp/icon-button/outlined/selected-hover-state-layer-color",    "sys/state/Inverse-Primary/Opacity-08",    "Theme.of(context).colorScheme.inversePrimary.withValues(alpha: 0.08)"],
        ["comp/icon-button/outlined/selected-pressed-state-layer-color",  "sys/state/Inverse-Primary/Opacity-10",    "Theme.of(context).colorScheme.inversePrimary.withValues(alpha: 0.10)"],
                ["comp/icon-button/outlined/container-color",                 "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/icon-button/outlined/disabled-icon-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-button/outlined/disabled-outline-color",          "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-button/outlined/focus-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-10",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/icon-button/outlined/hover-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-08",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.08)"],
        ["comp/icon-button/outlined/icon-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/icon-button/outlined/outline-color",                   "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/icon-button/outlined/pressed-state-layer-color",       "sys/state/On-Surface-Variant/Opacity-10",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        // ── Icon button -- standard ───────────────────────────────────────────
        ["comp/icon-button/standard/container-color",                 "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/icon-button/standard/disabled-icon-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-button/standard/focus-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-10",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/icon-button/standard/hover-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-08",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.08)"],
        ["comp/icon-button/standard/icon-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/icon-button/standard/pressed-state-layer-color",       "sys/state/On-Surface-Variant/Opacity-10",  "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        // ── Icon button -- tonal ──────────────────────────────────────────────
        ["comp/icon-button/standard/selected-icon-color", "sys/color/on-primary", "Theme.of(context).colorScheme.onPrimary"],
        ["comp/icon-button/standard/selected-container-color", "sys/color/primary", "Theme.of(context).colorScheme.primary"],
        ["comp/icon-button/filled/selected-container-color",          "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/icon-button/tonal/selected-container-color",           "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/icon-button/standard/selected-focus-state-layer-color",  "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/icon-button/standard/selected-hover-state-layer-color",  "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/icon-button/standard/selected-pressed-state-layer-color","sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
                ["comp/icon-button/tonal/container-color",                    "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/icon-button/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-button/tonal/disabled-icon-color",                "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-button/tonal/focus-state-layer-color",            "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/icon-button/tonal/hover-state-layer-color",            "sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/icon-button/tonal/icon-color",                         "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/icon-button/tonal/pressed-state-layer-color",          "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        // ── Icon toggle -- filled ─────────────────────────────────────────────
        ["comp/icon-toggle/filled/container-color",                   "sys/color/surface-container",              "Theme.of(context).colorScheme.surfaceContainer"],
        ["comp/icon-toggle/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/filled/disabled-icon-color",               "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-toggle/filled/focus-state-layer-color",           "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/filled/hover-state-layer-color",           "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/icon-toggle/filled/icon-color",                        "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-toggle/filled/pressed-state-layer-color",         "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/filled/selected-container-color",          "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/icon-toggle/filled/selected-focus-state-layer-color",   "sys/state/On-Primary/Opacity-10",   "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/filled/selected-hover-state-layer-color",   "sys/state/On-Primary/Opacity-08",   "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/icon-toggle/filled/selected-pressed-state-layer-color", "sys/state/On-Primary/Opacity-10",   "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
                ["comp/icon-toggle/filled/selected-icon-color",               "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        // ── Icon toggle -- outlined ───────────────────────────────────────────
        ["comp/icon-toggle/outlined/container-color",                 "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/icon-toggle/outlined/disabled-icon-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-toggle/outlined/disabled-outline-color",          "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/outlined/focus-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-10",          "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/outlined/hover-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-08",          "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.08)"],
        ["comp/icon-toggle/outlined/icon-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/icon-toggle/outlined/outline-color",                   "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/icon-toggle/outlined/pressed-state-layer-color",       "sys/state/On-Surface-Variant/Opacity-10",          "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/outlined/selected-container-color",        "sys/color/inverse-surface",                "Theme.of(context).colorScheme.inverseSurface"],
        ["comp/icon-toggle/outlined/selected-icon-color",             "sys/color/inverse-on-surface",             "Theme.of(context).colorScheme.onInverseSurface"],
        // ── Icon toggle -- standard ───────────────────────────────────────────
        ["comp/icon-toggle/standard/container-color",                 "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/icon-toggle/standard/disabled-icon-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-toggle/standard/focus-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-10",          "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/standard/hover-state-layer-color",         "sys/state/On-Surface-Variant/Opacity-08",          "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.08)"],
        ["comp/icon-toggle/standard/icon-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/icon-toggle/standard/pressed-state-layer-color",       "sys/state/On-Surface-Variant/Opacity-10",          "Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/standard/selected-container-color",        "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/icon-toggle/standard/selected-icon-color",             "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        // ── Icon toggle -- tonal ──────────────────────────────────────────────
        ["comp/icon-toggle/tonal/container-color",                    "sys/color/surface-container",              "Theme.of(context).colorScheme.surfaceContainer"],
        ["comp/icon-toggle/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/tonal/disabled-icon-color",                "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/icon-toggle/tonal/focus-state-layer-color",            "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/tonal/hover-state-layer-color",            "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/icon-toggle/tonal/icon-color",                         "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/icon-toggle/tonal/pressed-state-layer-color",          "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/tonal/selected-container-color",           "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/icon-toggle/tonal/selected-focus-state-layer-color",    "sys/state/On-Secondary-Container/Opacity-10", "Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/icon-toggle/tonal/selected-hover-state-layer-color",    "sys/state/On-Secondary-Container/Opacity-08", "Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/icon-toggle/tonal/selected-pressed-state-layer-color",  "sys/state/On-Secondary-Container/Opacity-10", "Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
                ["comp/icon-toggle/tonal/selected-icon-color",                "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        // ── Divider ───────────────────────────────────────────────────────────
        // ── FAB -- extended ────────────────────────────────────────────────────
        // extended FAB: size-only variant -- no color tokens (colors come from style variant)
        // ── FAB -- large ───────────────────────────────────────────────────────
        // large FAB: size-only variant -- no color tokens (colors come from style variant)
        // ── FAB -- primary ─────────────────────────────────────────────────────
        ["comp/fab/primary-container/container-color",                          "sys/color/primary-container",              "Theme.of(context).colorScheme.primaryContainer"],
        ["comp/fab/primary-container/focus-state-layer-color",                  "sys/state/On-Primary-Container/Opacity-10","Theme.of(context).colorScheme.onPrimaryContainer.withValues(alpha: 0.10)"],
        ["comp/fab/primary-container/hover-state-layer-color",                  "sys/state/On-Primary-Container/Opacity-08","Theme.of(context).colorScheme.onPrimaryContainer.withValues(alpha: 0.08)"],
        ["comp/fab/primary-container/icon-color",                               "sys/color/on-primary-container",           "Theme.of(context).colorScheme.onPrimaryContainer"],
        ["comp/fab/primary-container/pressed-state-layer-color",                "sys/state/On-Primary-Container/Opacity-10","Theme.of(context).colorScheme.onPrimaryContainer.withValues(alpha: 0.10)"],
        // ── FAB secondary
        ["comp/fab/secondary-container/container-color",                        "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/fab/secondary-container/focus-state-layer-color",                "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/fab/secondary-container/hover-state-layer-color",                "sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/fab/secondary-container/icon-color",                             "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/fab/secondary-container/pressed-state-layer-color",              "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        // ── FAB tertiary (container)
        ["comp/fab/tertiary-container/container-color",                         "sys/color/tertiary-container",             "Theme.of(context).colorScheme.tertiaryContainer"],
        ["comp/fab/tertiary-container/focus-state-layer-color",                 "sys/state/On-Tertiary-Container/Opacity-10","Theme.of(context).colorScheme.onTertiaryContainer.withValues(alpha: 0.10)"],
        ["comp/fab/tertiary-container/hover-state-layer-color",                 "sys/state/On-Tertiary-Container/Opacity-08","Theme.of(context).colorScheme.onTertiaryContainer.withValues(alpha: 0.08)"],
        ["comp/fab/tertiary-container/icon-color",                              "sys/color/on-tertiary-container",          "Theme.of(context).colorScheme.onTertiaryContainer"],
        ["comp/fab/tertiary-container/pressed-state-layer-color",               "sys/state/On-Tertiary-Container/Opacity-10","Theme.of(context).colorScheme.onTertiaryContainer.withValues(alpha: 0.10)"],
        // ── FAB menu (container = surface, FABs inside handle their own colors)

        // ── FAB surface-primary (Style = "Primary" -- container IS primary color)
        ["comp/fab/primary/container-color",                  "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/fab/primary/icon-color",                       "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/fab/primary/focus-state-layer-color",          "sys/state/On-Primary/Opacity-10",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/fab/primary/hover-state-layer-color",          "sys/state/On-Primary/Opacity-08",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/fab/primary/pressed-state-layer-color",        "sys/state/On-Primary/Opacity-10",          "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        // ── FAB surface-secondary (Style = "Secondary" -- container IS secondary color)
        ["comp/fab/secondary/container-color",                "sys/color/secondary",                      "Theme.of(context).colorScheme.secondary"],
        ["comp/fab/secondary/icon-color", "sys/color/on-primary", "Theme.of(context).colorScheme.onPrimary"],
        ["comp/fab/secondary/focus-state-layer-color", "sys/state/On-Primary/Opacity-10", "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/fab/secondary/hover-state-layer-color", "sys/state/On-Primary/Opacity-08", "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/fab/secondary/pressed-state-layer-color", "sys/state/On-Primary/Opacity-10", "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        // ── FAB surface-tertiary (Style = "Tertiary" -- container IS tertiary color)
        ["comp/fab/tertiary/container-color",                 "sys/color/tertiary",                       "Theme.of(context).colorScheme.tertiary"],
        ["comp/fab/tertiary/icon-color", "sys/color/on-primary", "Theme.of(context).colorScheme.onPrimary"],
        ["comp/fab/tertiary/focus-state-layer-color", "sys/state/On-Primary/Opacity-10", "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        ["comp/fab/tertiary/hover-state-layer-color", "sys/state/On-Primary/Opacity-08", "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)"],
        ["comp/fab/tertiary/pressed-state-layer-color", "sys/state/On-Primary/Opacity-10", "Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.10)"],
        // ── FAB -- small ───────────────────────────────────────────────────────
        // small FAB: size-only variant -- no color tokens (colors come from style variant)
        // ── List ──────────────────────────────────────────────────────────────
        // ── Menu ──────────────────────────────────────────────────────────────
        // ── Navigation bar ────────────────────────────────────────────────────
        ["comp/navigation-bar/active-indicator-color",                "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/navigation-bar/active-indicator-focus-state-layer-color","sys/state/On-Surface/Opacity-10",        "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/navigation-bar/active-indicator-hover-state-layer-color","sys/state/On-Surface/Opacity-08",        "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/navigation-bar/container-color",                       "sys/color/surface-container",              "Theme.of(context).colorScheme.surfaceContainer"],
        ["comp/navigation-bar/icon-color",                            "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-bar/indicator-icon-color",                  "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/navigation-bar/label-color",                           "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-bar/selected-icon-color",                   "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/navigation-bar/selected-label-color",                  "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        // ── Navigation drawer ─────────────────────────────────────────────────
        ["comp/navigation-drawer/active-indicator-color",             "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/navigation-drawer/active-indicator-focus-state-layer-color","sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/navigation-drawer/active-indicator-hover-state-layer-color","sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/navigation-drawer/container-color",                    "sys/color/surface-container-low",          "Theme.of(context).colorScheme.surfaceContainerLow"],
        ["comp/navigation-drawer/divider-color",                      "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        ["comp/navigation-drawer/headline-color",                     "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-drawer/icon-color",                         "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-drawer/label-color",                        "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-drawer/scrim-color",                        "sys/color/scrim",                          "Theme.of(context).colorScheme.scrim"],
        ["comp/navigation-drawer/selected-icon-color",                "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/navigation-drawer/selected-label-color",               "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        // ── Navigation rail ───────────────────────────────────────────────────
        ["comp/navigation-rail/active-indicator-color",               "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/navigation-rail/active-indicator-focus-state-layer-color","sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/navigation-rail/active-indicator-hover-state-layer-color","sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/navigation-rail/container-color",                      "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/navigation-rail/icon-color",                           "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-rail/indicator-icon-color",                 "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/navigation-rail/label-color",                          "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/navigation-rail/selected-label-color",                 "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/navigation-rail/active-indicator-pressed-state-layer-color","sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        // ── Progress indicator -- circular ─────────────────────────────────────
        ["comp/progress-indicator/circular/active-indicator-color",   "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/progress-indicator/circular/track-color",              "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        // ── Progress indicator -- linear ───────────────────────────────────────
        ["comp/progress-indicator/linear/active-indicator-color",     "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/progress-indicator/linear/container-color",            "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["comp/progress-indicator/linear/stop-indicator-color",       "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        // ── Radio button ──────────────────────────────────────────────────────
        ["comp/radio-button/disabled-selected-container-color",       "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/radio-button/disabled-unselected-outline-color",       "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/radio-button/focus-state-layer-color",                 "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/radio-button/hover-state-layer-color",                 "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/radio-button/selected-container-color",                "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/radio-button/selected-focus-state-layer-color",        "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/radio-button/selected-hover-state-layer-color",        "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/radio-button/unselected-outline-color",                "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Search ────────────────────────────────────────────────────────────
        ["comp/search/container-color",                               "sys/color/surface-container-high",         "Theme.of(context).colorScheme.surfaceContainerHigh"],
        ["comp/search/divider-color",                                 "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        ["comp/search/hover-state-layer-color",                       "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/search/input-color",                                   "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/search/leading-icon-color",                            "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/search/placeholder-color",                             "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/search/trailing-icon-color",                           "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Segmented button ──────────────────────────────────────────────────
        ["comp/segmented-button/container-color",                     "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/segmented-button/disabled-container-color",            "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/segmented-button/disabled-icon-color",                 "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/segmented-button/disabled-label-color",                "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/segmented-button/disabled-outline-color",              "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/segmented-button/focus-state-layer-color",             "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/segmented-button/hover-state-layer-color",             "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/segmented-button/selected-focus-state-layer-color",    "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/segmented-button/selected-hover-state-layer-color",    "sys/state/On-Secondary-Container/Opacity-08","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.08)"],
        ["comp/segmented-button/selected-pressed-state-layer-color",  "sys/state/On-Secondary-Container/Opacity-10","Theme.of(context).colorScheme.onSecondaryContainer.withValues(alpha: 0.10)"],
        ["comp/segmented-button/icon-color",                          "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/segmented-button/label-color",                         "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/segmented-button/outline-color",                       "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/segmented-button/selected-container-color",            "sys/color/secondary-container",            "Theme.of(context).colorScheme.secondaryContainer"],
        ["comp/segmented-button/selected-icon-color",                 "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        ["comp/segmented-button/selected-label-color",                "sys/color/on-secondary-container",         "Theme.of(context).colorScheme.onSecondaryContainer"],
        // ── Side sheet ────────────────────────────────────────────────────────
        // ── Slider ────────────────────────────────────────────────────────────
        ["comp/slider/active-track-color",                            "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/slider/disabled-active-track-color",                   "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/slider/disabled-handle-color",                         "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/slider/disabled-inactive-track-color",                 "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/slider/focus-state-layer-color",                       "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/slider/handle-color",                                  "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/slider/hover-state-layer-color",                       "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/slider/inactive-track-color",                          "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["comp/slider/label-container-color",                         "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/slider/label-label-color",                             "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        // ── Snackbar ──────────────────────────────────────────────────────────
        ["comp/snackbar/action-label-color",                          "sys/color/inverse-primary",                "Theme.of(context).colorScheme.inversePrimary"],
        ["comp/snackbar/close-icon-color",                            "sys/color/inverse-on-surface",             "Theme.of(context).colorScheme.onInverseSurface"],
        ["comp/snackbar/container-color",                             "sys/color/inverse-surface",                "Theme.of(context).colorScheme.inverseSurface"],
        ["comp/snackbar/icon-color",                                  "sys/color/inverse-on-surface",             "Theme.of(context).colorScheme.onInverseSurface"],
        ["comp/snackbar/label-color",                                 "sys/color/inverse-on-surface",             "Theme.of(context).colorScheme.onInverseSurface"],
        // ── Switch ────────────────────────────────────────────────────────────
        ["comp/switch/disabled-selected-handle-color",                "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/switch/disabled-selected-track-color",                 "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/switch/disabled-track-color",                          "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["comp/switch/disabled-unselected-handle-color",              "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/switch/focus-state-layer-color",                       "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/switch/hover-state-layer-color",                       "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/switch/selected-handle-color",                         "sys/color/on-primary",                     "Theme.of(context).colorScheme.onPrimary"],
        ["comp/switch/selected-icon-color",                           "sys/color/on-primary-container",           "Theme.of(context).colorScheme.onPrimaryContainer"],  // M3: icon on selected handle uses on-primary-container
        ["comp/switch/selected-track-color",                          "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/switch/unselected-focus-state-layer-color",            "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/switch/unselected-handle-color",                       "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/switch/unselected-hover-state-layer-color",            "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/switch/unselected-icon-color",                         "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["comp/switch/unselected-track-color",                        "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        // ── Tab ───────────────────────────────────────────────────────────────
        ["comp/tab/active-icon-color",                                "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/tab/active-indicator-color",                           "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/tab/active-label-color",                               "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/tab/container-color",                                  "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/tab/divider-color",                                    "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        ["comp/tab/focus-state-layer-color",                          "sys/state/Primary/Opacity-10",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.10)"],
        ["comp/tab/hover-state-layer-color",                          "sys/state/Primary/Opacity-08",             "Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)"],
        ["comp/tab/inactive-icon-color",                              "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/tab/inactive-label-color",                             "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Text field -- outlined ─────────────────────────────────────────────
        ["comp/text-field/outlined/caret-color",                      "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/text-field/outlined/container-color",                  "sys/color/surface",                        "Colors.transparent"],  // outlined field has no container fill
        ["comp/text-field/outlined/disabled-input-color",             "sys/state/On-Surface/Opacity-38",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.38)"],
        ["comp/text-field/outlined/disabled-label-color",             "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/text-field/outlined/disabled-outline-color",           "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/text-field/outlined/error-focus-outline-color",        "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/outlined/error-hover-outline-color",        "sys/color/on-error",                       "Theme.of(context).colorScheme.onError"],
        ["comp/text-field/outlined/error-label-color",                "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/outlined/error-outline-color",              "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/outlined/error-supporting-text-color",      "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/outlined/error-trailing-icon-color",        "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/outlined/focus-outline-color",              "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/text-field/outlined/hover-outline-color",              "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/text-field/outlined/hover-state-layer-color",          "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/text-field/outlined/input-color",                      "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/text-field/outlined/label-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/outlined/leading-icon-color",               "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/outlined/outline-color",                    "sys/color/outline",                        "Theme.of(context).colorScheme.outline"],
        ["comp/text-field/outlined/placeholder-color",                "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/outlined/supporting-text-color",            "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/outlined/trailing-icon-color",              "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],

        // Text field -- filled
        ["comp/text-field/filled/active-indicator-color",             "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/filled/caret-color",                        "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/text-field/filled/container-color",                    "sys/color/surface-container-highest",      "Theme.of(context).colorScheme.surfaceContainerHighest"],
        ["comp/text-field/filled/disabled-active-indicator-color",    "sys/state/On-Surface/Opacity-10",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/text-field/filled/disabled-container-color",           "sys/state/On-Surface/Opacity-12",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.12)"],
        ["comp/text-field/filled/disabled-input-color",               "sys/state/On-Surface/Opacity-38",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.38)"],
        ["comp/text-field/filled/disabled-label-color",               "sys/color/on-surface",                                "Theme.of(context).colorScheme.onSurface"],
        ["comp/text-field/filled/disabled-leading-icon-color",        "sys/state/On-Surface/Opacity-38",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.38)"],
        ["comp/text-field/filled/disabled-trailing-icon-color",       "sys/state/On-Surface/Opacity-38",                     "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.38)"],
        ["comp/text-field/filled/error-active-indicator-color",       "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/filled/error-focus-active-indicator-color", "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/filled/error-hover-active-indicator-color", "sys/color/on-error",                       "Theme.of(context).colorScheme.onError"],
        ["comp/text-field/filled/error-label-color",                  "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/filled/error-supporting-text-color",        "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/filled/error-trailing-icon-color",          "sys/color/error",                          "Theme.of(context).colorScheme.error"],
        ["comp/text-field/filled/focus-active-indicator-color",       "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/text-field/filled/focus-label-color",                  "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/text-field/filled/hover-active-indicator-color",       "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/text-field/filled/hover-state-layer-color",            "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/text-field/filled/input-color",                        "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/text-field/filled/label-color",                        "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/filled/leading-icon-color",                 "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/filled/placeholder-color",                  "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/filled/supporting-text-color",              "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/text-field/filled/trailing-icon-color",                "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],

        // Secondary tab (same colors as primary tab, different indicator placement)
        ["comp/tab/secondary/active-icon-color",                      "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/tab/secondary/active-indicator-color",                 "sys/color/primary",                        "Theme.of(context).colorScheme.primary"],
        ["comp/tab/secondary/active-label-color",                     "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/tab/secondary/container-color",                        "sys/color/surface",                        "Theme.of(context).colorScheme.surface"],
        ["comp/tab/secondary/divider-color",                          "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        ["comp/tab/secondary/focus-state-layer-color",                "sys/state/On-Surface/Opacity-10",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10)"],
        ["comp/tab/secondary/hover-state-layer-color",                "sys/state/On-Surface/Opacity-08",          "Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.08)"],
        ["comp/tab/secondary/inactive-icon-color",                    "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/tab/secondary/inactive-label-color",                   "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],

        // Context menu (same as comp/menu -- alias)

        // Exposed dropdown menu

        // Rich tooltip
        ["comp/tooltip/rich/action-label-color",                      "sys/color/inverse-primary",                "Theme.of(context).colorScheme.inversePrimary"],
        ["comp/tooltip/rich/container-color",                         "sys/color/surface-container",              "Theme.of(context).colorScheme.surfaceContainer"],
        ["comp/tooltip/rich/supporting-text-color",                   "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        ["comp/tooltip/rich/title-color",                             "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],

        // Search view (expanded full-screen)
        ["comp/search/view/container-color",                          "sys/color/surface-container-high",         "Theme.of(context).colorScheme.surfaceContainerHigh"],
        ["comp/search/view/divider-color",                            "sys/color/outline-variant",                "Theme.of(context).colorScheme.outlineVariant"],
        ["comp/search/view/header-container-color",                   "sys/color/surface-container-high",         "Theme.of(context).colorScheme.surfaceContainerHigh"],
        ["comp/search/view/input-color",                              "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/search/view/leading-icon-color",                       "sys/color/on-surface",                     "Theme.of(context).colorScheme.onSurface"],
        ["comp/search/view/scrim-color",                              "sys/color/scrim",                          "Theme.of(context).colorScheme.scrim"],
        ["comp/search/view/trailing-icon-color",                      "sys/color/on-surface-variant",             "Theme.of(context).colorScheme.onSurfaceVariant"],
        // ── Time picker ───────────────────────────────────────────────────────
        // ── Toolbar ───────────────────────────────────────────────────────────
        // ── Tooltip ───────────────────────────────────────────────────────────
        ["comp/tooltip/container-color",                              "sys/color/inverse-surface",                "Theme.of(context).colorScheme.inverseSurface"],
        ["comp/tooltip/label-color",                                  "sys/color/inverse-on-surface",             "Theme.of(context).colorScheme.onInverseSurface"],
    ];

    let count = 0;
    for (const [name, source, flutterSyntax] of tokens) {
        const sourceVar = findVariable(source, colorCol) || findVariable(source);
        const variable = getOrCreateVariable(name, componentCol, "COLOR");

        // Spec baseline: always write the spec value.
        // Discovery runs after this and will overwrite with kit value where found.
        if (sourceVar) {
            try { variable.setValueForMode(modeId, aliasOf(sourceVar)); } catch (_) {}
        }
        // Description = token name + MCP note for state-layer tokens
        // Code syntax = token ref + Flutter expression
        const tokenRef = name;
        setCodeSyntax(variable, tokenRef, tokenRef, `${flutterSyntax}`);
        // State-layer comp tokens: add description clarifying they are documentation-only.
        // Component nodes use paint bindings (fill color → sys/color/*, fill opacity → ref/opacity/*)
        // rather than binding to this comp token directly.
        if (name.includes("state-layer-color")) {
            try {
                const stParts  = source.split("/"); // e.g. ["sys","state","On-Primary","Opacity-08"]
                const refOpNum = stParts[3] ? stParts[3].replace("Opacity-", "") : "";
                const colorRole = stParts[2] ? "sys/color/" + stParts[2].toLowerCase() : "";
                variable.description = "Documentation only -- not bound to nodes directly. " + "State layer nodes use two live paint bindings: " + "  fill color   → " + colorRole + " variable " + "  fill opacity → ref/opacity/" + refOpNum + " FLOAT variable " + "Flutter: " + flutterSyntax;
            } catch (_) {}
        }
        count += 1;
    }
    return count;
}
// ─────────────────────────────────────────────────────────────────────────────
// Architecture B – Discovery-driven component token generation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * buildFlutterSyntax
 * ------------------
 * Converts a sys/* variable name to its Flutter code expression.
 *
 *   sys/color/on-primary           → Theme.of(context).colorScheme.onPrimary
 *   sys/state/On-Primary/Opacity-08 → Theme.of(context).colorScheme.onPrimary.withValues(alpha: 0.08)
 *   Schemes/On Primary             → Theme.of(context).colorScheme.onPrimary
 */
function buildFlutterSyntax(sysVarName) {
    if (!sysVarName) return "";
    if (sysVarName.startsWith("sys/state/")) {
        // "sys/state/On-Primary/Opacity-08" → ".onPrimary.withValues(alpha: 0.08)"
        const parts   = sysVarName.split("/");
        const roleKebab = parts[2] || "";  // "On-Primary"
        const opPart    = parts[3] || "";  // "Opacity-08"
        const roleCamel = roleKebab
            .replace(/-([A-Za-z])/g, (_, c) => c.toUpperCase())
            .replace(/^([A-Z])/, c => c.toLowerCase());
        const opDigits  = opPart.replace(/^Opacity-/i, "");   // "08" | "10" | "16"
        const opDecimal = "0." + opDigits;                     // "0.08"
        return `Theme.of(context).colorScheme.${roleCamel}.withValues(alpha: ${opDecimal})`;
    }
    let role = sysVarName
        .replace(/^sys\/color\//, "")
        .replace(/^Schemes\//, "")
        .trim();
    // "on-primary-container" OR "On Primary Container" → "onPrimaryContainer"
    role = role.replace(/\s+/g, "-").toLowerCase();
    const camel = role.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    return `Theme.of(context).colorScheme.${camel}`;
}

/**
 * deriveSuffixesForToken
 * -----------------------
 * Maps (role, sysVarName, nodeType, variantProps, isStroke, nodeName)
 * to one or more { suffix, sysVarName } pairs for the discovered token.
 *
 * Returns null  → structural node; caller should fall back to inferTokenSuffix.
 * Returns []    → nothing to generate for this node.
 * Returns [...] → one or more tokens to create.
 *
 * Rules:
 *   state-layer  Opacity-08 → hover-state-layer-color
 *   state-layer  Opacity-10 → focus-state-layer-color + pressed-state-layer-color
 *   state-layer  Opacity-16 → drag-state-layer-color
 *   container    normal     → container-color
 *   container    disabled   → disabled-container-color
 *   container    selected   → selected-container-color
 *   container    error      → error-container-color
 *   on-content   TEXT       → label-color (+ state prefix)
 *   on-content   VECTOR     → icon-color  (+ state prefix)
 *   outline      normal     → outline-color
 */
function deriveSuffixesForToken(role, sysVarName, nodeType, variantProps, isStroke, nodeName) {
    var vp       = variantProps || {};
    var stateVal = ((vp["State"] || vp["state"] || "") + "").toLowerCase();
    var isDisabled = stateVal === "disabled";
    // Expand selected detection to cover all M3 kit variant property conventions:
    //   "Selected": "True"   → toggle button, chip, icon toggle
    //   "Checked":  "true"   → checkbox, segmented button segment
    //   "Active":   "true"   → tab, nav rail indicator
    //   "On":       "true"   → switch
    //   State = "Selected"   → nav bar item
    var isSelected =
        vp["Selected"] === "True"  || vp["Selected"] === "true"  ||
        vp["Checked"]  === "true"  || vp["Checked"]  === "True"  ||
        vp["Active"]   === "true"  || vp["Active"]   === "True"  ||
        vp["On"]       === "true"  || vp["On"]       === "True"  ||
        stateVal === "selected"    || stateVal === "checked"      ||
        stateVal === "active"      || stateVal === "on";
    var typeErr    = ((vp["Type"] || vp["Error"] || "") + "").toLowerCase();
    var isError    = typeErr === "error" || stateVal === "error" || typeErr.includes("error");
    var isText     = nodeType === "TEXT";
    var n          = (nodeName || "").toLowerCase().trim();
    // Treat icon-named INSTANCE nodes as vectors -- M3 kit wraps icon vectors in instances
    var isIconInst = nodeType === "INSTANCE" &&
        (n === "icon" || n === "icon (selected)" ||
         (n.includes("icon") && n.length <= 20));
    var isVector   = nodeType === "VECTOR" || nodeType === "BOOLEAN_OPERATION" || isIconInst;
    var isInstance = nodeType === "INSTANCE" && !isIconInst;

    // ── State-layer: opacity encodes the interaction type ─────────────────────
    if (role === "state-layer") {
        var opM = sysVarName.match(/Opacity-(\d+)/i);
        if (!opM) return [];
        var opNum = opM[1];
        if (opNum === "08") return [{ suffix: "hover-state-layer-color",    sysVarName: sysVarName }];
        if (opNum === "10") return [
            { suffix: "focus-state-layer-color",   sysVarName: sysVarName },
            { suffix: "pressed-state-layer-color", sysVarName: sysVarName },
        ];
        if (opNum === "16") return [{ suffix: "drag-state-layer-color", sysVarName: sysVarName }];
        return [];
    }

    // ── Structural sub-roles: delegate to inferTokenSuffix ───────────────────
    // These node names encode a semantic beyond container/label/icon/outline that
    // schemeNameToRole() can't derive from the variable name alone.
    var STRUCTURAL = [
        "active indicator", "active-indicator", "inactive", "track", "handle",
        "divider", "caret", "placeholder", "supporting text", "supporting-text",
        "overline", "scrim", "drag handle", "drag-handle", "leading", "trailing",
        "headline", "subhead", "label container", "label-container",
        "stop indicator", "stop-indicator", "value label", "period selector",
        "clock dial", "time display",
    ];
    for (var si = 0; si < STRUCTURAL.length; si++) {
        if (n.includes(STRUCTURAL[si])) return null; // use inferTokenSuffix
    }

    // ── Container ─────────────────────────────────────────────────────────────
    if (role === "container") {
        if (isDisabled) return [{ suffix: "disabled-container-color", sysVarName: sysVarName }];
        if (isError)    return [{ suffix: "error-container-color",    sysVarName: sysVarName }];
        if (isSelected) return [{ suffix: "selected-container-color", sysVarName: sysVarName }];
        return [{ suffix: "container-color", sysVarName: sysVarName }];
    }

    // ── On-content (foreground) ───────────────────────────────────────────────
    if (role === "on-content") {
        var base = (isVector || isInstance) ? "icon-color" : "label-color";
        if (isDisabled) return [{ suffix: "disabled-" + base, sysVarName: sysVarName }];
        if (isError)    return [{ suffix: "error-"    + base, sysVarName: sysVarName }];
        if (isSelected) return [{ suffix: "selected-" + base, sysVarName: sysVarName }];
        return [{ suffix: base, sysVarName: sysVarName }];
    }

    // ── Outline ───────────────────────────────────────────────────────────────
    if (role === "outline") {
        if (isDisabled) return [{ suffix: "disabled-outline-color", sysVarName: sysVarName }];
        if (isError)    return [{ suffix: "error-outline-color",    sysVarName: sysVarName }];
        return [{ suffix: "outline-color", sysVarName: sysVarName }];
    }

    return [];
}

/**
 * discoverAndCreateCompTokens  (Architecture B – Step 1)
 * -------------------------------------------------------
 * Replaces the 420-row hardcoded table in createComponentTokens.
 *
 * Algorithm:
 *   For each COMPONENT node on every relevant page:
 *     1. Infer comp/* prefix (inferPrefixForComponent -- existing)
 *     2. Walk each descendant node + fills/strokes
 *     3. Read the existing variable binding (or style name as fallback)
 *     4. Walk alias chain → reach sys/* or Schemes/* variable
 *     5. Map variable name → role (schemeNameToRole -- existing)
 *     6. Derive token suffix(es) from role + nodeType + variantProps
 *        (deriveSuffixesForToken above; falls back to inferTokenSuffix for
 *         structural nodes like active-indicator, track, etc.)
 *     7. getOrCreate "prefix/suffix" COLOR variable → alias to sys/* var
 *
 * Deduplication: first occurrence wins (Map<tokenName, sysVar>).
 * Idempotent: re-running updates the alias without creating duplicates.
 *
 * Returns the number of comp/* tokens created or updated.
 */
function discoverAndCreateCompTokens(componentCol, colorCol) {
    var modeResult = ensureModes(componentCol, ["Value"]);
    var modeId     = modeResult[0];

    invalidateVarCache();
    var allVars    = figma.variables.getLocalVariables();
    var allVarsById  = new Map();
    var sysVarByName = new Map();
    for (var vi = 0; vi < allVars.length; vi++) {
        var v = allVars[vi];
        allVarsById.set(v.id, v);
        if (v.name.startsWith("sys/") || v.name.startsWith("Schemes/") || v.name.startsWith("ref/")) {
            sysVarByName.set(v.name, v);
        }
    }

    // Style-id → sys var name (handles nodes still on paint styles)
    var styleIdToSysName = new Map();
    var styleIdToName    = new Map();
    var allStyles = figma.getLocalPaintStyles();
    for (var sti = 0; sti < allStyles.length; sti++) {
        var style = allStyles[sti];
        styleIdToName.set(style.id, style.name);
        var sysName = styleNameToSysVar(style.name);
        if (sysName) styleIdToSysName.set(style.id, sysName);
    }

    // Walk alias chain: varId -> sys/* Variable (max 6 hops)
    // Walk alias chain: varId → sys/* Variable (max 6 hops).
    // Prefers sys/color/* or sys/state/* over Schemes/* so that comp tokens always
    // alias the sys tier rather than jumping straight to the M3 kit Schemes tier.
    // If no sys/* is found but a Schemes/* is reached, that is returned as fallback.
    function resolveSysVar(varId) {
        var cur = allVarsById.get(varId);
        var schemesFallback = null;
        for (var d = 0; cur && d < 6; d++) {
            if (cur.name.startsWith("sys/color/") || cur.name.startsWith("sys/state/")) {
                return cur; // preferred -- stays at sys tier
            }
            if (cur.name.startsWith("Schemes/")) {
                // Record as fallback but keep walking -- sys/color/* may be upstream
                if (!schemesFallback) schemesFallback = cur;
            }
            var modeIds = Object.keys(cur.valuesByMode);
            if (!modeIds.length) break;
            var val = cur.valuesByMode[modeIds[0]];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") break;
            cur = allVarsById.get(val.id);
        }
        return schemesFallback; // use Schemes/* if no sys/* found
    }

    // Discovered tokens: tokenName → { sysVar, flutterSyntax }
    //
    // Dedup strategy: (tokenName + "|" + sysVar.id)
    //   -- same token name from the SAME sys var → deduplicated (idempotent across variants)
    //   -- same token name from DIFFERENT sys vars → last-write-wins (shouldn't normally
    //     happen; indicates two variants map different sys vars to the same role which
    //     means the suffix derivation is producing a collision -- prefer the later one
    //     so selected/specific states don't get overwritten by generic ones)
    //
    // This is a tighter dedup than first-wins-by-tokenName: it allows the SAME
    // token name to be set by a different sys var (e.g. on a second pass), while
    // still preventing the exact same (token, sysVar) pair from being registered twice.
    var discovered = new Map();          // tokenName → { sysVar, flutterSyntax }
    var discoveredKeys = new Set();      // tokenName + "|" + sysVar.id -- exact-pair dedup
    function addToken(tokenName, sysVar) {
        var exactKey = tokenName + "|" + sysVar.id;
        if (discoveredKeys.has(exactKey)) return; // exact same (token, sysVar) already registered
        discoveredKeys.add(exactKey);
        // If the token name already exists with a DIFFERENT sys var, the new one wins
        // only if the previous entry came from a more "generic" state. We use a simple
        // rule: keep whichever sys var's name has higher specificity (more path segments).
        if (discovered.has(tokenName)) {
            var prev = discovered.get(tokenName);
            // Prefer state-specific (selected/disabled) sys vars over generic ones
            var prevSpecificity = prev.sysVar.name.split("/").length;
            var newSpecificity  = sysVar.name.split("/").length;
            if (newSpecificity <= prevSpecificity) return; // existing is equally or more specific
        }
        discovered.set(tokenName, {
            sysVar:        sysVar,
            flutterSyntax: buildFlutterSyntax(sysVar.name),
        });
    }

    var SKIP_RX = [
        /^logos?$/i, /^icons?$/i, /^shapes?$/i, /^examples?$/i,
        /^styles?$/i, /^utilities$/i, /^utility$/i, /^assets?$/i,
        /^stickers?$/i, /^illustrations?$/i, /^guidelines?$/i,
        /^cover$/i, /^about$/i, /^changelog$/i, /^readme$/i,
        /^elevation$/i, /^typescale$/i, /^typography$/i, /^motion$/i,
        /^spacing$/i, /^grid$/i, /^layout$/i,
    ];

    var pages = figma.root.children;
    for (var pi = 0; pi < pages.length; pi++) {
        var page = pages[pi];
        if (SKIP_RX.some(function(rx) { return rx.test(page.name.trim()); })) continue;

        var components = getComponentNodesForPage(page);
        for (var ci = 0; ci < components.length; ci++) {
            var component = components[ci];
            var prefix    = inferPrefixForComponent(component);
            if (!prefix) continue;

            var variantProps = (component.variantProperties && typeof component.variantProperties === "object")
                ? component.variantProperties : null;

            // ── Canonical-state filter ────────────────────────────────────────
            // Only Enabled (and Disabled) state components contribute to
            // container-color, label-color, icon-color, and outline-color tokens.
            // Hovered / Focused / Pressed components have transient visual overlays
            // that pollute these tokens with wrong sys/* values.
            // State-layer tokens (hover/focus/pressed-state-layer-color) are exempt
            // from this filter -- they are ONLY generated from those exact states.
            var vpState = variantProps
                ? ((variantProps["State"] || variantProps["state"] || "") + "").toLowerCase()
                : "";
            var isTransientState = vpState === "hovered" || vpState === "focused" ||
                                   vpState === "pressed"  || vpState === "dragged";

            // ── Dark-mode context filter ──────────────────────────────────────
            // M3 kit pages have both light and dark mode sections.
            // Dark-mode components sit inside a frame with a dark background fill.
            // We skip dark-mode context components so only light-mode values
            // drive the comp/* aliases (dark mode resolves correctly at runtime
            // through the M3 Color collection's Dark mode).
            var isInDarkContext = false;
            {
                var ancestor = component.parent;
                var hops = 0;
                while (ancestor && ancestor.type !== "PAGE" && hops < 6) {
                    if ("fills" in ancestor && Array.isArray(ancestor.fills)) {
                        for (var fi2 = 0; fi2 < ancestor.fills.length; fi2++) {
                            var fill = ancestor.fills[fi2];
                            if (fill.type === "SOLID" && fill.color) {
                                // Perceived luminance -- dark if < 0.15
                                var lum = 0.2126 * fill.color.r + 0.7152 * fill.color.g + 0.0722 * fill.color.b;
                                if (lum < 0.15) { isInDarkContext = true; break; }
                            }
                        }
                    }
                    if (isInDarkContext) break;
                    ancestor = ancestor.parent;
                    hops++;
                }
            }

            // Walk root + all descendants that have fills or strokes
            var nodes = [component];
            var desc = component.findAll(function(n) { return "fills" in n || "strokes" in n; });
            for (var di = 0; di < desc.length; di++) nodes.push(desc[di]);

            for (var ni = 0; ni < nodes.length; ni++) {
                var node     = nodes[ni];
                var nodeName = (node === component) ? component.name : node.name;

                var fields = ["fills", "strokes"];
                for (var fi = 0; fi < fields.length; fi++) {
                    var field    = fields[fi];
                    var isStroke = (field === "strokes");

                    // Skip annotation strokes: no paints at all
                    if (isStroke) {
                        var strokePaints = node.strokes;
                        if (!Array.isArray(strokePaints) || !strokePaints.length) continue;
                        // Skip strokes that have no style AND no variable binding
                        var hasSid = node.strokeStyleId && node.strokeStyleId !== "";
                        var bvStr  = node.boundVariables && node.boundVariables.strokes;
                        var hasVarBind = bvStr && bvStr.length > 0;
                        if (!hasSid && !hasVarBind) continue;
                    }

                    // ── Priority 1: variable binding (kit-native) ──────────────
                    // Any variable NOT from the Component Tokens collection is
                    // kit-native: Schemes/*, sys/color/*, M3/*, ref/* all count.
                    // Only comp/* variables (Component Tokens collection) came from
                    // a previous Bind run and must be skipped.
                    var resolvedSysVar = null;
                    var bv     = node.boundVariables;
                    var bvFld  = bv && bv[field];
                    if (bvFld && bvFld.length) {
                        var immediateVar = allVarsById.get(bvFld[0].id);
                        var isFromCompTokens = immediateVar &&
                            immediateVar.variableCollectionId === componentCol.id;
                        if (!isFromCompTokens) {
                            resolvedSysVar = resolveSysVar(bvFld[0].id);
                        }
                        // comp/* bindings → skip (came from a previous Bind run)
                    }

                    // ── Priority 2: paint style name ──────────────────────────
                    if (!resolvedSysVar) {
                        var styleIdFld = (field === "fills") ? "fillStyleId" : "strokeStyleId";
                        var sid        = node[styleIdFld];
                        if (sid) {
                            var resolvedSysName = styleIdToSysName.get(sid);
                            if (resolvedSysName) resolvedSysVar = sysVarByName.get(resolvedSysName) || null;
                        }
                    }

                    if (!resolvedSysVar) continue;

                    // ── Map variable name → semantic role ─────────────────────
                    var role = schemeNameToRole(resolvedSysVar.name);
                    if (!role) continue;

                    // ── Derive suffix(es) ─────────────────────────────────────
                    var suffixResults = deriveSuffixesForToken(
                        role, resolvedSysVar.name, node.type, variantProps, isStroke, nodeName
                    );

                    if (suffixResults === null) {
                        // Structural node -- fall back to name-based inference
                        var styleIdFld2  = (field === "fills") ? "fillStyleId" : "strokeStyleId";
                        var sid2         = node[styleIdFld2];
                        var styleName2   = sid2 ? (styleIdToName.get(sid2) || null) : null;
                        var inferredSuffix = inferTokenSuffix(
                            nodeName, isStroke, styleName2,
                            component.name, prefix, variantProps, node.type
                        );
                        // Skip non-state-layer tokens from transient-state or dark-mode-context components
                        if (inferredSuffix && !(isTransientState && !inferredSuffix.includes("state-layer"))
                                          && !isInDarkContext) {
                            addToken(prefix + "/" + inferredSuffix, resolvedSysVar);
                        }
                    } else {
                        for (var ri = 0; ri < suffixResults.length; ri++) {
                            var sr         = suffixResults[ri];
                            var targetSysVar = sysVarByName.get(sr.sysVarName) || resolvedSysVar;
                            // Skip non-state-layer tokens from transient-state or dark-mode-context components
                            if (!(isTransientState && !sr.suffix.includes("state-layer"))
                                && !isInDarkContext) {
                                addToken(prefix + "/" + sr.suffix, targetSysVar);
                            }
                        }
                    }
                } // fields
            } // nodes
        } // components
    } // pages

    // ── Write discovered kit values to existing comp/* tokens only ───────────
    // Rule 2: kit wins over spec. Overwrite spec value with kit-sourced sys/*.
    // Never create new tokens here -- only update pre-existing ones from the spec list.
    var count = 0;
    for (var entry of discovered) {
        var tokenName  = entry[0];
        var data       = entry[1];
        // Only update tokens that already exist (created by spec list in step 1)
        var variable   = findVariable(tokenName, componentCol);
        if (!variable) continue; // not in spec list → skip
        try { variable.setValueForMode(modeId, aliasOf(data.sysVar)); } catch(_) {}
        setCodeSyntax(variable, data.flutterSyntax, tokenName, data.flutterSyntax);
        // Add description to state-layer tokens -- MCP clarity
        if (tokenName.includes("state-layer-color") && data.sysVar) {
            try {
                var svParts  = data.sysVar.name.split("/");
                var refOpNum = svParts[3] ? svParts[3].replace("Opacity-", "") : "";
                var colorRole = svParts[2] ? "sys/color/" + svParts[2].toLowerCase() : "";
                variable.description = "Documentation only -- not bound to nodes directly. " + "State layer nodes use two live paint bindings: " + "  fill color   → " + colorRole + " variable " + "  fill opacity → ref/opacity/" + refOpNum + " FLOAT variable " + "Flutter: " + data.flutterSyntax;
            } catch (_) {}
        }
        count++;
    }

    invalidateVarCache();
    return count;
}

function generateDartTheme(colors) {
    return `import 'package:flutter/material.dart';

class AppTheme {
  static const Color primary = Color(0xFF${colors.primary.replace("#", "").toUpperCase()});
  static const Color secondary = Color(0xFF${colors.secondary.replace("#", "").toUpperCase()});
  static const Color tertiary = Color(0xFF${colors.tertiary.replace("#", "").toUpperCase()});
  static const Color neutral = Color(0xFF${colors.neutral.replace("#", "").toUpperCase()});

  static ColorScheme lightScheme() => ColorScheme.fromSeed(
    seedColor: primary,
    primary: primary,
    secondary: secondary,
    tertiary: tertiary,
    surface: neutral,
    brightness: Brightness.light,
  );

  static ThemeData light() {
    final scheme = lightScheme();
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      textTheme: Typography.material2021().black,
    );
  }
}
`;
}

function getComponentNodesForPage(page) {
    return page.findAll((node) => node.type === "COMPONENT");
}
// Maps a component or layer name → comp/* prefix.
// Ordered from most-specific to least-specific to avoid false matches.
// PAGE-NAME ALIASES: maps Figma M3 Kit page names → canonical component key
// These match the exact page labels visible in the screenshot (case-insensitive).
const PAGE_NAME_MAP = {
    "app bars":             "comp/top-app-bar",
    "app bar":              "comp/top-app-bar",
    "badges":               "comp/badge",
    "badge":                "comp/badge",
    "buttons":              "comp/button/filled",
    "button":               "comp/button/filled",
    "split button":         "comp/split-button",
    "split buttons":        "comp/split-button",
    "cards":                "comp/card/elevated",
    "card":                 "comp/card/elevated",
    "carousel":             "comp/carousel",
    "checkboxes":           "comp/checkbox",
    "checkbox":             "comp/checkbox",
    "chips":                "comp/chip/assist",
    "chip":                 "comp/chip/assist",
    "date & time pickers":  "comp/date-picker",
    "date and time pickers":"comp/date-picker",
    "date pickers":         "comp/date-picker",
    "time pickers":         "comp/time-picker",
    "dialogs":              "comp/dialog",
    "dialog":               "comp/dialog",
    "dividers":             "comp/divider",
    "divider":              "comp/divider",
    "fabs":                 "comp/fab/primary-container",
    "fab":                  "comp/fab/primary-container",
    "floating action buttons": "comp/fab/primary-container",
    "fab - secondary container": "comp/fab/secondary-container",
    "fab - tertiary container":  "comp/fab/tertiary-container",
    "fab - secondary":      "comp/fab/secondary",
    "fab - tertiary":       "comp/fab/tertiary",
    "fab secondary":        "comp/fab/secondary",
    "fab tertiary":         "comp/fab/tertiary",
    "lists":                "comp/list/item",
    "list":                 "comp/list/item",
    "loading & progress":   "comp/progress-indicator/linear",
    "loading and progress": "comp/progress-indicator/linear",
    "loading":              "comp/progress-indicator/linear",
    "progress":             "comp/progress-indicator/linear",
    "menus":                "comp/menu",
    "menu":                 "comp/menu",
    "context menu":         "comp/context-menu",
    "context menus":        "comp/context-menu",
    "dropdown menu":        "comp/dropdown-menu",
    "dropdown menus":       "comp/dropdown-menu",
    "exposed dropdown":     "comp/dropdown-menu",
    "navigation":           "comp/navigation-bar",
    "radio button":         "comp/radio-button",
    "radio buttons":        "comp/radio-button",
    "search":               "comp/search",
    "search bar":           "comp/search",
    "search view":          "comp/search/view",
    "sheets":               "comp/bottom-sheet",
    "sheet":                "comp/bottom-sheet",
    "sliders":              "comp/slider",
    "slider":               "comp/slider",
    "snackbar":             "comp/snackbar",
    "snackbars":            "comp/snackbar",
    "switch":               "comp/switch",
    "switches":             "comp/switch",
    "tabs":                 "comp/tab",
    "tab":                  "comp/tab",
    "secondary tabs":       "comp/tab/secondary",
    "secondary tab":        "comp/tab/secondary",
    "text fields":          "comp/text-field/outlined",
    "text field":           "comp/text-field/outlined",
    "filled text field":    "comp/text-field/filled",
    "filled text fields":   "comp/text-field/filled",
    "outlined text field":  "comp/text-field/outlined",
    "icon button":          "comp/icon-button/standard",
    "icon button - tonal":  "comp/icon-button/tonal",
    "icon button - outline":"comp/icon-button/outlined",
    "icon button - outlined":"comp/icon-button/outlined",
    "icon button - filled": "comp/icon-button/filled",
    "icon toggle":          "comp/icon-toggle/standard",
    "icon toggle button":   "comp/icon-toggle/standard",
    "icon toggleable":      "comp/icon-toggle/standard",
    "icon togglable":       "comp/icon-toggle/standard",
    "icon toggle - tonal":  "comp/icon-toggle/tonal",
    "icon toggleable - tonal": "comp/icon-toggle/tonal",
    "icon togglable - tonal":  "comp/icon-toggle/tonal",
    "icon toggle - outline":"comp/icon-toggle/outlined",
    "icon toggle - outlined":"comp/icon-toggle/outlined",
    "icon toggleable - outlined":"comp/icon-toggle/outlined",
    "icon togglable - outlined": "comp/icon-toggle/outlined",
    "icon toggle - filled": "comp/icon-toggle/filled",
    "icon toggleable - filled": "comp/icon-toggle/filled",
    "icon togglable - filled":  "comp/icon-toggle/filled",
    "toggle button":             "comp/toggle-button/filled",
    "toggle button - filled":    "comp/toggle-button/filled",
    "toggle button - tonal":     "comp/toggle-button/tonal",
    "toggle button - tonal filled":"comp/toggle-button/tonal",
    "toggle button - outline":   "comp/toggle-button/outlined",
    "toggle button - outlined":  "comp/toggle-button/outlined",
    "toggle button - elevated":  "comp/toggle-button/elevated",
    "icon button":               "comp/icon-button/standard",
    "icon button - filled":      "comp/icon-button/filled",
    "icon button - tonal":       "comp/icon-button/tonal",
    "icon button - outline":     "comp/icon-button/outlined",
    "icon button - outlined":    "comp/icon-button/outlined",
    "icon toggle":               "comp/icon-toggle/standard",
    "icon toggle button":        "comp/icon-toggle/standard",
    "icon toggleable":           "comp/icon-toggle/standard",
    "icon togglable":            "comp/icon-toggle/standard",
    "icon toggle - filled":      "comp/icon-toggle/filled",
    "icon toggleable - filled":  "comp/icon-toggle/filled",
    "icon togglable - filled":   "comp/icon-toggle/filled",
    "icon toggle - tonal":       "comp/icon-toggle/tonal",
    "icon toggleable - tonal":   "comp/icon-toggle/tonal",
    "icon togglable - tonal":    "comp/icon-toggle/tonal",
    "icon toggle - outline":     "comp/icon-toggle/outlined",
    "icon toggle - outlined":    "comp/icon-toggle/outlined",
    "icon toggleable - outlined":"comp/icon-toggle/outlined",
    "icon togglable - outlined": "comp/icon-toggle/outlined",
    "toolbars":             "comp/toolbar",
    "toolbar":              "comp/toolbar",
    "tooltips":             "comp/tooltip",
    "tooltip":              "comp/tooltip",
    "rich tooltip":         "comp/tooltip/rich",
    "rich tooltips":        "comp/tooltip/rich",
    "segmented buttons":    "comp/segmented-button",
    "segmented button":     "comp/segmented-button",
    "connected button group": "comp/segmented-button",
    "connected button groups": "comp/segmented-button",
    "button group":         "comp/segmented-button",
    "button groups":        "comp/segmented-button",
    "fab menu":             "comp/fab-menu",
    "fab menus":            "comp/fab-menu",
};
function inferComponentPrefix(text) {
    const v = text.toLowerCase().trim();
    const inferButtonVariant = (value, fallback) => {
        if (value.includes("tonal"))
            return "tonal";
        if (value.includes("outline") || value.includes("outlined"))
            return "outlined";
        if (value.includes("elevated"))
            return "elevated";
        if (value.includes("text"))
            return "text";
        return fallback;
    };
    // 1. Exact page-name match first (handles "Badges", "App bars", "Loading & progress" etc.)
    if (PAGE_NAME_MAP[v])
        return PAGE_NAME_MAP[v];
    // 2. Partial / keyword matching for component node names
    // ── App bars ──────────────────────────────────────────────────────────────
    if (v.includes("top app bar") || v.includes("top-app-bar"))
        return "comp/top-app-bar";
    if (v.includes("bottom app bar") || v.includes("bottom-app-bar"))
        return "comp/bottom-app-bar";
    if (v.includes("app bar") || v.includes("app-bar"))
        return "comp/top-app-bar";
    // ── Toggle / icon button families ────────────────────────────────────────
    if (v.includes("segmented button") || v.includes("segmented-button"))
        return "comp/segmented-button";
    // Connected button group -- maps to segmented-button tokens
    if (v.includes("connected button group") || v.includes("connected-button-group") ||
        v.includes("connected button") || v.includes("button group"))
        return "comp/segmented-button";
    if ((v.includes("icon toggle") || v.includes("icon toggl") || (v.includes("toggl") && v.includes("icon") && v.includes("button"))))
        return `comp/icon-toggle/${inferButtonVariant(v, "standard")}`;
    if (v.includes("toggle button") || v.includes("toggle-button"))
        return `comp/toggle-button/${inferButtonVariant(v, "filled")}`;
    if (v.includes("icon button") || v.includes("icon-button"))
        return `comp/icon-button/${inferButtonVariant(v, "standard")}`;
    // ── Buttons ───────────────────────────────────────────────────────────────
    // Button style variants -- order matters: most-specific FIRST
    // M3 kit frame names: "Button", "Button - filled", "Button - outline",
    //                     "Button - tonal", "Button - elevated", "Button - text"
    if (v.includes("button/filled") || v === "button - filled" || v === "button filled")
        return "comp/button/filled";
    if (v.includes("button/tonal") || (v.includes("tonal") && v.includes("button") && !v.includes("toggle")))
        return "comp/button/tonal";
    // Split button -- sys-direct (no comp/* tokens)
    if (v.includes("split button") || v.includes("split-button"))
        return "comp/split-button";
    if (v.includes("button/outlined") || v.includes("button - outlined") ||
        v.includes("button/outline")  || v.includes("button - outline") ||
        (v.includes("outline") && v.includes("button") && !v.includes("toggle")))
        return "comp/button/outlined";
    if (v.includes("text button") || v.includes("button/text") ||
        v.includes("button - text") || (v.includes("text") && v.includes("button") && !v.includes("toggle")))
        return "comp/button/text";
    if (v.includes("button/elevated") || v.includes("button - elevated") ||
        (v.includes("elevated") && v.includes("button") && !v.includes("toggle")))
        return "comp/button/elevated";
    if (v.includes("button") && !v.includes("toggle") && !v.includes("icon"))
        return "comp/button/filled";
    // ── FAB ───────────────────────────────────────────────────────────────────
    // FAB menu is a separate component -- must be caught before generic "fab"
    if (v.includes("fab menu") || v.includes("fab-menu"))
        return "comp/fab-menu";
    if (v.includes("extended fab"))
        return "comp/fab/extended";
    if (v.includes("large fab"))
        return "comp/fab/large";
    if (v.includes("small fab"))
        return "comp/fab/small";
    if (v.includes("fab") && (v.includes("secondary container") || v.includes("secondary-container")))
        return "comp/fab/secondary-container";
    if (v.includes("fab") && (v.includes("tertiary container") || v.includes("tertiary-container")))
        return "comp/fab/tertiary-container";
    if (v.includes("fab") && v.includes("secondary"))
        return "comp/fab/secondary";
    if (v.includes("fab") && v.includes("tertiary"))
        return "comp/fab/tertiary";
    if (v.includes("fab"))
        return "comp/fab/primary-container";
    // ── Carousel ──────────────────────────────────────────────────────────────
    if (v.includes("carousel"))
        return "comp/carousel";
    // ── Chips ─────────────────────────────────────────────────────────────────
    if (v.includes("assist chip") || (v.includes("assist") && v.includes("chip")))
        return "comp/chip/assist";
    if (v.includes("filter chip") || (v.includes("filter") && v.includes("chip")))
        return "comp/chip/filter";
    if (v.includes("input chip") || (v.includes("input") && v.includes("chip")))
        return "comp/chip/input";
    if (v.includes("suggestion chip") || (v.includes("suggestion") && v.includes("chip")))
        return "comp/chip/suggestion";
    if (v.includes("chip"))
        return "comp/chip/assist";
    // ── Badge ─────────────────────────────────────────────────────────────────
    if (v.includes("badge"))
        return "comp/badge";
    // ── Cards ─────────────────────────────────────────────────────────────────
    if (v.includes("elevated card") || (v.includes("elevated") && v.includes("card")))
        return "comp/card/elevated";
    if (v.includes("filled card") || (v.includes("filled") && v.includes("card")))
        return "comp/card/filled";
    if (v.includes("outlined card") || (v.includes("outlined") && v.includes("card")))
        return "comp/card/outlined";
    if (v.includes("card"))
        return "comp/card/elevated";
    // ── Navigation ────────────────────────────────────────────────────────────
    if (v.includes("navigation bar") || v.includes("navigation-bar"))
        return "comp/navigation-bar";
    if (v.includes("navigation drawer") || v.includes("navigation-drawer"))
        return "comp/navigation-drawer";
    if (v.includes("navigation rail") || v.includes("navigation-rail"))
        return "comp/navigation-rail";
    if (v.includes("navigation"))
        return "comp/navigation-bar";
    // ── Search ────────────────────────────────────────────────────────────────
    if (v.includes("search view") || v.includes("search-view"))
        return "comp/search/view";
    if (v.includes("search bar") || v.includes("search-bar"))
        return "comp/search";
    if (v.includes("search"))
        return "comp/search";
    // ── Text field ────────────────────────────────────────────────────────────
    if (v.includes("filled text field") || v.includes("filled text-field"))
        return "comp/text-field/filled";
    if (v.includes("outlined text field") || v.includes("outlined text-field"))
        return "comp/text-field/outlined";
    if (v.includes("text field") || v.includes("textfield") || v.includes("text-field"))
        return "comp/text-field/outlined";
    // ── Sheets ────────────────────────────────────────────────────────────────
    if (v.includes("bottom sheet") || v.includes("bottom-sheet"))
        return "comp/bottom-sheet";
    if (v.includes("side sheet") || v.includes("side-sheet"))
        return "comp/side-sheet";
    if (v.includes("sheet"))
        return "comp/bottom-sheet";
    // ── Dialog ────────────────────────────────────────────────────────────────
    if (v.includes("dialog"))
        return "comp/dialog";
    // ── Snackbar ──────────────────────────────────────────────────────────────
    if (v.includes("snackbar") || v.includes("snack bar"))
        return "comp/snackbar";
    // ── Tooltip ───────────────────────────────────────────────────────────────
    if (v.includes("rich tooltip") || v.includes("rich-tooltip"))
        return "comp/tooltip/rich";
    if (v.includes("tooltip"))
        return "comp/tooltip";
    // ── Toolbar ───────────────────────────────────────────────────────────────
    if (v.includes("toolbar") || v.includes("tool bar"))
        return "comp/toolbar";
    // ── List / menu / divider ─────────────────────────────────────────────────
    if (v.includes("list item") || v.includes("list-item"))
        return "comp/list/item";
    if (v.includes("context menu") || v.includes("context-menu"))
        return "comp/context-menu";
    if (v.includes("dropdown menu") || v.includes("dropdown-menu") || v.includes("exposed dropdown"))
        return "comp/dropdown-menu";
    if (v.includes("menu item") || v.includes("menu-item"))
        return "comp/menu/item";
    if (v.includes("menu"))
        return "comp/menu";
    if (v.includes("divider"))
        return "comp/divider";
    // ── Switch / checkbox / radio ─────────────────────────────────────────────
    if (v.includes("switch"))
        return "comp/switch";
    if (v.includes("checkbox"))
        return "comp/checkbox";
    if (v.includes("radio"))
        return "comp/radio-button";
    // ── Slider / progress ─────────────────────────────────────────────────────
    if (v.includes("slider"))
        return "comp/slider";
    if (v.includes("loading") || v.includes("progress") || v.includes("linear indicator"))
        return "comp/progress-indicator/linear";
    if (v.includes("circular indicator") || v.includes("circular progress"))
        return "comp/progress-indicator/circular";
    // ── Tab / segmented button ────────────────────────────────────────────────
    if (v.includes("secondary tab") || v.includes("secondary-tab"))
        return "comp/tab/secondary";
    if (v.includes("tab"))
        return "comp/tab";
    // ── Date / time picker ────────────────────────────────────────────────────
    if (v.includes("date picker") || v.includes("date-picker"))
        return "comp/date-picker";
    if (v.includes("time picker") || v.includes("time-picker"))
        return "comp/time-picker";
    return null;
}
// Infer prefix from a COMPONENT node: try component name first, fall back to parent frame/page name.
function refineSegmentedPrefix(prefix, component) {
    // Connected button group / segmented button:
    // "Round" type → uses corner/full shape token
    // "Square" type → uses corner/medium shape token
    // Both use the same color tokens -- only shape differs
    // Shape is handled in bindShapeForComponent via variantProperties
    return prefix; // color prefix stays comp/segmented-button regardless of Round/Square
}

function refineFabPrefix(prefix, component) {
    // Don't refine fab-menu -- it's not a style variant
    if (prefix === "comp/fab-menu") return prefix;
    // Refine comp/fab/* prefix using variant properties and component name.
    // M3 FAB has 6 style variants:
    //   "Primary container"   → comp/fab/primary   (uses primary-container color)
    //   "Secondary container" → comp/fab/secondary
    //   "Tertiary container"  → comp/fab/tertiary
    //   "Primary"             → comp/fab/surface-primary   (uses surface + primary icon)
    //   "Secondary"           → comp/fab/surface-secondary
    //   "Tertiary"            → comp/fab/surface-tertiary
    if (!prefix || !prefix.startsWith("comp/fab")) return prefix;

    var styleVal = "";
    if (component.variantProperties) {
        const vp = component.variantProperties;
        const keys = ["Style", "Container", "Color", "Colour", "Type", "Variant"];
        for (var ki = 0; ki < keys.length; ki++) {
            if (vp[keys[ki]]) { styleVal = (vp[keys[ki]] + "").toLowerCase().trim(); break; }
        }
    }
    // Also check component name as fallback
    if (!styleVal) styleVal = component.name.toLowerCase();

    // Exact matches first (order matters -- "secondary container" must beat "secondary")
    // Token names mirror M3 variant names exactly:
    //   "Primary container" → comp/fab/primary-container
    //   "Primary"           → comp/fab/primary
    if (styleVal === "secondary container" || styleVal === "secondary-container") return "comp/fab/secondary-container";
    if (styleVal === "tertiary container"  || styleVal === "tertiary-container")  return "comp/fab/tertiary-container";
    if (styleVal === "primary container"   || styleVal === "primary-container")   return "comp/fab/primary-container";
    if (styleVal === "secondary")  return "comp/fab/secondary";
    if (styleVal === "tertiary")   return "comp/fab/tertiary";
    if (styleVal === "primary")    return "comp/fab/primary";

    // Partial matches
    if (styleVal.includes("secondary container") || styleVal.includes("secondary-container")) return "comp/fab/secondary-container";
    if (styleVal.includes("tertiary container")  || styleVal.includes("tertiary-container"))  return "comp/fab/tertiary-container";
    if (styleVal.includes("primary container")   || styleVal.includes("primary-container"))   return "comp/fab/primary-container";
    if (styleVal.includes("secondary")) return styleVal.includes("container") ? "comp/fab/secondary-container" : "comp/fab/secondary";
    if (styleVal.includes("tertiary"))  return styleVal.includes("container") ? "comp/fab/tertiary-container"  : "comp/fab/tertiary";
    if (styleVal.includes("primary"))   return styleVal.includes("container") ? "comp/fab/primary-container"   : "comp/fab/primary";

    return prefix;
}

/**
 * refineIconButtonPrefix
 * ----------------------
 * M3 kit icon buttons are named "Round, XLarge, Default, Enabled" -- the style
 * (Filled / Tonal / Outlined / Standard) is NOT in the name, it lives only in
 * variantProperties.Style. Name-only inference always defaults to "standard",
 * causing filled icon buttons to get on-surface-variant instead of on-primary.
 *
 * This reads variantProperties to get the real style and returns the correct prefix.
 * Only fires for comp/icon-button/* and comp/icon-toggle/* prefixes.
 */
function refineIconButtonPrefix(prefix, component) {
    if (!prefix) return prefix;
    const isIconButton = prefix.startsWith("comp/icon-button/");
    const isIconToggle = prefix.startsWith("comp/icon-toggle/");
    if (!isIconButton && !isIconToggle) return prefix;

    const vp = (typeof component.variantProperties === "object" && component.variantProperties !== null)
        ? component.variantProperties : null;
    if (!vp) return prefix;

    // M3 kit uses "Style" property; some community kits use "Type" or "Variant"
    const styleRaw = (
        vp["Style"]   || vp["style"]   ||
        vp["Type"]    || vp["type"]    ||
        vp["Variant"] || vp["variant"] || ""
    ).toLowerCase().trim();

    if (!styleRaw) return prefix;

    const base = isIconToggle ? "comp/icon-toggle" : "comp/icon-button";
    if (styleRaw === "filled")   return `${base}/filled`;
    if (styleRaw === "tonal")    return `${base}/tonal`;
    if (styleRaw === "outlined") return `${base}/outlined`;
    if (styleRaw === "standard") return `${base}/standard`;

    return prefix; // unrecognised style value -- keep name-based result
}

function inferPrefixForComponent(component) {
    const fromName = inferComponentPrefix(component.name);
    if (fromName) {
        return refineIconButtonPrefix(refineFabPrefix(fromName, component), component);
    }
    // Walk up the node tree looking for a named frame that hints the component type
    let parent = component.parent;
    while (parent && parent.type !== "PAGE") {
        const fromParent = inferComponentPrefix(parent.name);
        if (fromParent)
            return refineIconButtonPrefix(refineFabPrefix(fromParent, component), component);
        parent = parent.parent;
    }
    // Last resort: use page name
    if (parent && parent.type === "PAGE") {
        const fromPage = inferComponentPrefix(parent.name);
        if (fromPage)
            return refineIconButtonPrefix(refineFabPrefix(fromPage, component), component);
    }
    return null; // unknown -- will be skipped
}
// Kept for scanForBind page-level summary (uses page name only for the UI badge)
function describePagePrefix(page) {
    var _a;
    return (_a = inferComponentPrefix(page.name)) !== null && _a !== void 0 ? _a : "comp/*";
}
function scanForBind() {
    const pages = figma.root.children
        .filter((node) => node.type === "PAGE")
        .map((page) => {
        const components = getComponentNodesForPage(page);
        const prefix = describePagePrefix(page);
        return {
            pageId: page.id,
            pageName: page.name,
            compCount: components.length,
            prefixes: [prefix],
        };
    })
        .filter((entry) => entry.compCount > 0);
    post("bindScanResult", { pages });
}
function findBindableVariable(name) {
    // Always scope to "Component Tokens" collection to avoid matching
    // variables with the same name in other collections (e.g. M3/sys/light/*).
    const compCol = getCollection("Component Tokens");
    if (compCol)
        return findVariable(name, compCol);
    // Fallback: unscoped search (should not normally happen post-generate)
    return findVariable(name);
}
// Infer the token suffix from a layer name + whether the field is a stroke.
// Layer name takes priority; isStroke is only the final fallback for nameless borders.
function inferTokenSuffix(nodeName, isStroke, styleName, componentName, prefix, variantProps, nodeType) {
    const n = nodeName.toLowerCase().trim();
    const componentContext = (componentName || "").toLowerCase();
    const context = `${n} ${componentContext}`.trim();
    // ── 0a. State-layer / Ripple name check -- MUST come before node-type override ──
    // Ripple nodes are VECTOR/BOOLEAN_OPERATION in Figma, so node-type routing would
    // wrongly assign them icon-color. Name takes priority here.
    if (n.includes("ripple"))
        return "pressed-state-layer-color";
    if (n.includes("focus indicator") || n.includes("focus-indicator"))
        return "focus-state-layer-color";
    if (n === "state-layer" || n === "state layer")  {
        // Read State from variantProps -- check both capitalised and lowercase keys
        const variantState = (variantProps && (variantProps["State"] || variantProps["state"]))
            ? (variantProps["State"] || variantProps["state"]).toLowerCase() : null;
        // Disabled/Enabled state-layers must never be bound:
        //   - variantProps check: catches explicit State="Disabled" on variant components
        //   - context check: catches disabled encoded in the component NAME (e.g. "Elevated, Label only, Disabled")
        //     when variantProps is null or doesn't carry the State property
        const isDisabledOrEnabled =
            variantState === "disabled" || variantState === "enabled" ||
            context.includes("disabled") || context.includes(", enabled");
        if (isDisabledOrEnabled) return null;
        // Check Selected variant -- selected state layers use different tokens
        const isSelected = (variantProps && variantProps["Selected"] === "True");
        const sel = isSelected ? "selected-" : "";
        if (variantState === "pressed")  return sel + "pressed-state-layer-color";
        if (variantState === "focused")  return sel + "focus-state-layer-color";
        if (variantState === "hovered")  return sel + "hover-state-layer-color";
        if (variantState === "dragged")  return "drag-state-layer-color";
        return sel + "pressed-state-layer-color"; // fallback
    }
    // ── 0b. Node-type override -- TEXT ≠ ICON (only for genuine content nodes) ─
    // Figma node type is guaranteed. Use it to lock TEXT→label and VECTOR→icon.
    // Ripple/state-layer vectors are already handled above.
    if (nodeType === "TEXT") {
        if ((variantProps && variantProps["State"] === "Disabled") || context.includes("disabled"))
            return "disabled-label-color";
        if (variantProps && variantProps["Selected"] === "True")
            return "selected-label-color";
        return "label-color";
    }
    // Non-icon INSTANCE nodes (avatars, favicons, branded icons, etc.) must be
    // skipped entirely -- their fills are design elements, not semantic token slots.
    if (nodeType === "INSTANCE") {
        const isIconInst = n === "icon" || n === "icon (selected)" ||
            n.endsWith("/icon") || n.startsWith("icon/") ||
            (n.includes("icon") && n.length <= 20);
        if (!isIconInst) return null;
    }
    // INSTANCE nodes named "icon" are icon component wrappers --
    // treat them the same as raw VECTOR nodes for token assignment.
    const isIconInstance = nodeType === "INSTANCE" &&
        (n === "icon" || n.endsWith("/icon") || n.startsWith("icon/") ||
         n === "icon (selected)" || n.includes("icon") && n.length <= 20);
    if (nodeType === "VECTOR" || nodeType === "BOOLEAN_OPERATION" || isIconInstance) {
        // Raw vector shapes and icon instances always take icon color
        if ((variantProps && variantProps["State"] === "Disabled") || context.includes("disabled"))
            return "disabled-icon-color";
        if (variantProps && variantProps["Selected"] === "True")
            return "selected-icon-color";
        return "icon-color";
    }
    // ── 1. State layers (remaining name patterns) ─────────────────────────────
    if (n.includes("hover state") || n.includes("hover-state") || n === "hover")
        return "hover-state-layer-color";
    if (n.includes("focus state") || n.includes("focus-state") || n === "focus")
        return "focus-state-layer-color";
    if (n.includes("pressed state") || n.includes("pressed-state") || n === "pressed")
        return "pressed-state-layer-color";
    if (n.includes("drag state") || n.includes("drag-state"))
        return "drag-state-layer-color";
    if (n.includes("state layer") || n.includes("state-layer")) {
        const variantState = (variantProps && (variantProps["State"] || variantProps["state"]))
            ? (variantProps["State"] || variantProps["state"]).toLowerCase() : null;
        // Skip disabled/enabled -- same dual check as block above
        const isDisabledOrEnabled2 =
            variantState === "disabled" || variantState === "enabled" ||
            context.includes("disabled") || context.includes(", enabled");
        if (isDisabledOrEnabled2) return null;
        const isSelectedState = (variantProps && variantProps["Selected"] === "True");
        const selPfx = isSelectedState ? "selected-" : "";
        if (variantState) {
            if (variantState === "pressed")       return selPfx + "pressed-state-layer-color";
            if (variantState === "focused")       return selPfx + "focus-state-layer-color";
            if (variantState === "hovered")       return selPfx + "hover-state-layer-color";
            if (variantState === "dragged")       return "drag-state-layer-color";
        }
        // Secondary signal: style name contains opacity level hint
        if (styleName) {
            const sl = styleName.toLowerCase();
            if (sl.includes("pressed")) return selPfx + "pressed-state-layer-color";
            if (sl.includes("focus"))   return selPfx + "focus-state-layer-color";
            if (sl.includes("drag"))    return "drag-state-layer-color";
            if (sl.includes("hover"))   return selPfx + "hover-state-layer-color";
        }
        return selPfx + "hover-state-layer-color"; // last resort default
    }
    // ── 2. Error variants (before generic outline/label/icon checks) ──────────
    if (n.includes("error") && (n.includes("outline") || n.includes("border") || n.includes("stroke") || isStroke))
        return "error-outline-color";
    if (n.includes("error") && n.includes("label"))
        return "error-label-color";
    if (n.includes("error") && n.includes("support"))
        return "error-supporting-text-color";
    if (n.includes("error") && (n.includes("trailing") || n.includes("icon")))
        return "error-trailing-icon-color";
    if (n.includes("error") && (n.includes("container") || n.includes("background")))
        return "error-container-color";
    if (n.includes("error") && n.includes("hover"))
        return "error-hover-state-layer-color";
    // ── 2b. Variant-level selected / disabled state carried by component name ─
    const isDisabledVariant = (variantProps && variantProps["State"] === "Disabled") || context.includes("disabled");
    if (isDisabledVariant) {
        // "Content" = container frame; treat same as container for disabled
        if (n === "content" || n.includes("container") || n.includes("background") || n.includes("surface") || n.includes("fill"))
            return "disabled-container-color";
        if (n.includes("label") || n.includes("text"))
            return "disabled-label-color";
        if (n.includes("icon"))
            return "disabled-icon-color";
        if (n.includes("outline") || n.includes("border") || isStroke)
            return "disabled-outline-color";
        // State-layer in disabled variant = no token (skip)
        if (n.includes("state-layer") || n.includes("state layer")) return null;
    }
    // Use variantProps.Selected when available (most reliable)
    // Also check context string for components that don't use variantProps
    const isSelectedVariant = (variantProps && variantProps["Selected"] === "True") || context.includes("selected=true");
    if (isSelectedVariant) {
        if (n.includes("container") || n.includes("background") || n.includes("surface") || n.includes("fill"))
            return "selected-container-color";
        if (n.includes("label") || n.includes("text"))
            return "selected-label-color";
        if (n.includes("icon"))
            return "selected-icon-color";
        // State layer in selected variant -- use variantState (already handled above)
        // but if we reach here via Strategy 2 fallback:
        if (n.includes("state-layer") || n.includes("state layer") || n.includes("ripple")) {
            const variantState = (variantProps && variantProps["State"]) ? variantProps["State"].toLowerCase() : null;
            if (variantState === "pressed") return "pressed-state-layer-color";
            if (variantState === "focused") return "focus-state-layer-color";
            return "hover-state-layer-color";
        }
    }
    // ── 3. Selected / unselected states (switch, checkbox, radio) ────────────
    if (n.includes("selected") && n.includes("handle"))
        return n.includes("unselected") ? "unselected-handle-color" : "selected-handle-color";
    if (n.includes("selected") && n.includes("track"))
        return n.includes("unselected") ? "unselected-track-color" : "selected-track-color";
    if (n.includes("selected") && n.includes("icon"))
        return n.includes("unselected") ? "unselected-icon-color" : "selected-icon-color";
    if (n.includes("selected") && (n.includes("container") || n.includes("background")))
        return n.includes("unselected") ? "unselected-container-color" : "selected-container-color";
    if (n.includes("selected") && (n.includes("label") || n.includes("text")))
        return n.includes("unselected") ? "unselected-label-color" : "selected-label-color";
    if (n === "unselected" || (n.includes("unselected") && !n.includes("icon") && !n.includes("track") && !n.includes("handle")))
        return isStroke ? "unselected-outline-color" : "unselected-track-color";
    // ── 4. Active / inactive ──────────────────────────────────────────────────
    if (n.includes("active indicator") || n.includes("active-indicator"))
        return "active-indicator-color";
    // NOTE: check "inactive" before "active" -- "inactive" contains the substring "active"
    if (n.includes("inactive") && n.includes("track"))
        return "inactive-track-color";
    if (n.includes("active") && n.includes("track"))
        return "active-track-color";
    if (n.includes("inactive") && (n.includes("label") || n.includes("text")))
        return "inactive-label-color";
    if (n.includes("active") && (n.includes("label") || n.includes("text")))
        return "active-label-color";
    if (n.includes("inactive") && n.includes("icon"))
        return "inactive-icon-color";
    // ── 5. Disabled states ────────────────────────────────────────────────────
    if (n.includes("disabled") && n.includes("selected") && n.includes("container"))
        return "disabled-selected-container-color";
    if (n.includes("disabled") && n.includes("unselected") && (n.includes("outline") || isStroke))
        return "disabled-unselected-outline-color";
    if (n.includes("disabled") && n.includes("container"))
        return "disabled-container-color";
    if (n.includes("disabled") && (n.includes("label") || n.includes("text")))
        return "disabled-label-color";
    if (n.includes("disabled") && n.includes("icon"))
        return "disabled-icon-color";
    if (n.includes("disabled") && (n.includes("outline") || isStroke))
        return "disabled-outline-color";
    if (n.includes("disabled") && n.includes("track"))
        return n.includes("active") ? "disabled-active-track-color" : "disabled-track-color";
    if (n.includes("disabled") && n.includes("handle"))
        return "disabled-handle-color";
    // ── 6. Named structural roles ─────────────────────────────────────────────
    if (n.includes("scrim") || n.includes("barrier") || n.includes("overlay"))
        return "scrim-color";
    if (n.includes("drag handle") || n.includes("drag-handle") || n === "handle indicator")
        return "drag-handle-color";
    if (n.includes("leading icon") || n.includes("leading-icon") || n === "leading")
        return "leading-icon-color";
    if (n.includes("trailing icon") || n.includes("trailing-icon") || n === "trailing")
        return "trailing-icon-color";
    if (n.includes("supporting text") || n.includes("supporting-text") || n.includes("support text"))
        return "supporting-text-color";
    if (n.includes("overline"))
        return "overline-color";
    if (n.includes("headline"))
        return "headline-color";
    if (n.includes("subhead"))
        return "subhead-color";
    if (n.includes("divider") || n === "separator")
        return "divider-color";
    if (n.includes("caret") || n.includes("cursor"))
        return "caret-color";
    if (n.includes("placeholder"))
        return "placeholder-color";
    if (n.includes("input"))
        return "input-color";
    // ── 7. Badge-specific ─────────────────────────────────────────────────────
    if (n === "badge" || n === "badge container" || n === "badge dot")
        return "container-color";
    if (n === "badge label" || n === "badge number")
        return "label-color";
    if (n === "small badge" || n === "small dot")
        return "small-badge-color";
    // Badge variant master nodes named "Size=Large" / "Size=Small".
    // The M3 kit places the container fill directly on the variant COMPONENT root
    // (no fillStyleId applied), so the suffix must be inferred from the variant
    // value rather than a style lookup.
    if (prefix === "comp/badge") {
        if (n.includes("size=small") || n === "small")
            return "small-badge-color";
        if (n.includes("size=large") || n.includes("size=") || n === "large")
            return "container-color";
    }
    // ── 8. Clock / time-picker specific ───────────────────────────────────────
    if (n.includes("clock dial") || n.includes("clock-dial"))
        return n.includes("label") ? "clock-dial-label-color" : "clock-dial-color";
    if (n.includes("period selector") || n.includes("period-selector"))
        return n.includes("selected") ? "period-selector-selected-container-color" : "period-selector-outline-color";
    if (n.includes("time display") || n.includes("selected time") || n.includes("time label"))
        return n.includes("label") || n.includes("text") ? "selected-time-label-color" : "selected-time-container-color";
    // ── 9. Track / handle (slider, switch) ───────────────────────────────────
    if (n.includes("track"))
        return n.includes("inactive") ? "inactive-track-color" : n.includes("active") ? "active-track-color" : "unselected-track-color";
    if (n === "handle" || n === "thumb")
        return "handle-color";
    if (n.includes("stop indicator") || n.includes("stop-indicator"))
        return "stop-indicator-color";
    if (n.includes("value label") || (n.includes("label") && n.includes("container")))
        return "label-container-color";
    // ── 10. Outline / stroke (name-first, then fallback to isStroke) ──────────
    if (n.includes("outline") || n.includes("border"))
        return "outline-color";
    if (n.includes("stroke") && isStroke)
        return "outline-color";
    // ── 11. Icon / label / text ───────────────────────────────────────────────
    if (n.includes("icon"))
        return "icon-color";
    if (n.includes("label") || n.includes("text"))
        return "label-color";
    // ── 12. Container / background / surface ──────────────────────────────────
    // "Content" in M3 kit = the container/background frame of a component.
    // Only applies to FILLS -- a node named "container" with a STROKE is an
    // outline/border, not a container fill (e.g. unselected checkbox border).
    if (!isStroke && (n === "content" || n.includes("container") || n.includes("background") || n.includes("surface") || n.includes("fill")))
        return "container-color";
    // ── 13. isStroke fallback ─────────────────────────────────────────────────
    // For strokes, check variantProps to return the most specific outline token.
    if (isStroke) {
        const selVal = variantProps && (variantProps["Selected"] || variantProps["selected"] || "");
        const stateVal = ((variantProps && (variantProps["State"] || variantProps["state"])) || "").toLowerCase();
        if (stateVal === "error")                         return "error-outline-color";
        if (selVal === "False" || selVal === "false")     return "unselected-outline-color";
        return "outline-color";
    }
    // ── 14. Component root node (same name as component, no descriptor) ───────
    // e.g. a COMPONENT node whose only fill IS the container color
    if (n === "badge" || n === "container" || n === "background")
        return "container-color";
    return null;
}
function bindPaintArray(node, field, variable) {
    // Detach any applied paint style first -- a style-driven node has empty fills
    // until the style is removed, at which point Figma materialises the paints.
    try {
        if (field === "fills" && node.fillStyleId) node.fillStyleId = "";
        if (field === "strokes" && node.strokeStyleId) node.strokeStyleId = "";
    } catch (_) {}
    const paints = node[field];
    // After detach, if still empty, create a default SOLID white paint to bind into
    let workPaints = (Array.isArray(paints) && paints.length > 0)
        ? paints
        : [{ type: "SOLID", color: { r: 1, g: 1, b: 1 }, opacity: 1 }];
    if (!workPaints.some((p) => p.type === "SOLID")) return false;
    const next = workPaints.map((paint) => {
        if (paint.type !== "SOLID") return paint;
        return clonePaint(paint, variable);
    });
    node[field] = next;
    return true;
}

// ── Sys-variable resolution helpers ──────────────────────────────────────────

/**
/**
 * resolveDirectSysVar
 * -------------------
 * Given a node + field, walks the variable alias chain (following through
 * comp/* tokens if needed) to find the underlying sys/color/* or sys/state/*
 * variable. Also falls back to paint style lookup.
 *
 * Used by Rule 1 (sys fallback): when no comp/* token exists for a node,
 * we bind the node directly to the sys/* it is currently using.
 */
function resolveDirectSysVar(node, field, caches) {
    const { allVarsById, styleIdToSysVarName, sysVarNameToId } = caches;

    const bv = node.boundVariables;
    const bvField = bv ? bv[field] : null;
    if (bvField && bvField.length) {
        let v = allVarsById.get(bvField[0].id);
        for (let depth = 0; v && depth < 8; depth++) {
            const n = v.name;
            if (n.startsWith("sys/color/") || n.startsWith("sys/state/") || n.startsWith("Schemes/")) {
                return v;
            }
            const modeId = Object.keys(v.valuesByMode)[0];
            if (!modeId) break;
            const val = v.valuesByMode[modeId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") break;
            const next = allVarsById.get(val.id);
            if (!next) break;
            v = next;
        }
    }

    const styleIdField = field === "fills" ? "fillStyleId" : "strokeStyleId";
    const styleId = node[styleIdField];
    if (styleId) {
        const sysName = styleIdToSysVarName.get(styleId);
        if (sysName) {
            const sysVarId = sysVarNameToId.get(sysName);
            if (sysVarId) return allVarsById.get(sysVarId) || null;
        }
    }

    return null;
}

// ── Style-aware binding helpers ───────────────────────────────────────────────
//
// Performance: ALL Figma API calls (getLocalVariables, getStyleById, etc.) happen
// ONCE before the loop. Inside the loop we only use pre-built Maps/caches.
//
// M3 kit style naming:
//   "M3/sys/light/primary"                    → sys/color/primary
//   "M3/state-layers/light/primary/opacity-08"→ sys/state/Primary/Opacity-08

/** Convert a M3 paint style name → sys/* variable name. Pure string transform, no API calls. */
function styleNameToSysVar(styleName) {
    if (!styleName) return null;
    const s = styleName.toLowerCase().trim();

    // ── State layer styles ────────────────────────────────────────────────────
    // Handles all known M3 kit formats:
    //   "State layers/Light/Primary/Opacity-0.10"
    //   "State layers/Dark/On-Primary/Opacity-10"
    //   "M3/State layers/Light/Primary/Opacity-0.08"
    const stateMatch = s.match(/state.?layers?\s*\/\s*(?:light|dark)\s*\/\s*([^/]+)\s*\/\s*opacity[.\-]?(0?\.?\d+)/);
    if (stateMatch) {
        // Role can be camelCase (onSurface), kebab-case (on-surface), or title (On Surface)
        // First get original-case segment from original style name
        const origParts = styleName.split("/");
        const lowParts  = s.split("/");
        const roleIdx   = lowParts.findIndex(p => p.trim() === stateMatch[1].trim());
        const roleRaw   = roleIdx >= 0 ? origParts[roleIdx].trim() : stateMatch[1].trim();
        // Split camelCase: "onSurface" → ["on","Surface"], "On-Surface" → ["On","Surface"]
        const roleParts = roleRaw
            .replace(/([A-Z])/g, " $1")   // camelCase → space-separated
            .split(/[-_\s]+/)
            .filter(Boolean)
            .map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
        const role = roleParts.join("-");
        const raw = stateMatch[2].replace("0.", "").replace(".", "");
        const opNum = raw.length === 1 ? "0" + raw : raw;
        return `sys/state/${role}/Opacity-${opNum}`;
    }

    // ── Sys color styles ──────────────────────────────────────────────────────
    // Handles:
    //   "sys/Light/primary"            (older M3 kit)
    //   "sys/Dark/on-primary"
    //   "M3/sys/color/primary"         (newer M3 kit)
    //   "Material/color/primary"       (community kits)
    //   "Material 3/color/primary"
    //   "M3/Light/primary"
    const sysFmts = [
        /(?:m3\/)?sys\/(?:light|dark)\/(.+)$/,
        /(?:m3\/)?sys\/color\/(.+)$/,
        /m3\/(?:light|dark)\/(.+)$/,
        /material(?:\s*3)?\/color\/(.+)$/,
    ];
    for (const rx of sysFmts) {
        const m = s.match(rx);
        if (m) return `sys/color/${m[1].trim()}`;
    }

    // ── Ref token styles ──────────────────────────────────────────────────────
    // Handles:
    //   "M3/ref/palette/primary/40"           (standard)
    //   "ref/Primary/Primary40"               → ref/palette/primary/40
    //   "M3/ref/error/error0"                 → ref/palette/error/0
    //   "M3/ref/neutral-variant/neutralVariant99" → ref/palette/neutral-variant/99
    //   "M3/ref/primary/primary40"            → ref/palette/primary/40
    const refM1 = s.match(/(?:m3\/)?ref\/palette\/(.+)$/);
    if (refM1) return `ref/palette/${refM1[1].trim()}`;

    // Format: M3/ref/<role>/<roleName><tone>  e.g. "M3/ref/error/error0"
    // The tone number is at the end; role is the second segment after "ref/"
    const refM3 = s.match(/(?:m3\/)?ref\/([^/]+)\/[^/]*?(\d+)$/);
    if (refM3) {
        const role = refM3[1].toLowerCase()
            .replace("neutralvariant", "neutral-variant")
            .replace("neutral variant", "neutral-variant");
        return `ref/palette/${role}/${refM3[2]}`;
    }

    return null;
}

/**
 * Build all caches needed for one page's binding pass.
 * Called ONCE per page -- never inside the node loop.
 *
 * Returns:
 *   styleIdToSysVarName : Map<styleId, sysVarName>
 *   sysVarIdToCompVar   : Map<sysVarId, Map<prefix, Variable>>
 *   compVarByName       : Map<varName, Variable>
 */
function buildBindingCaches() {
    // 1. All local variables (one API call)
    const allVars = figma.variables.getLocalVariables();
    const compCol = getCollection("Component Tokens");
    const compColId = compCol ? compCol.id : null;

    // 2. Map: sysVarId → { prefix → compVar }
    //    Walk all comp/* variables and index by the sysVar they alias
    const sysVarIdToCompVar = new Map();
    const compVarByName = new Map();
    if (compColId) {
        for (const v of allVars) {
            if (v.variableCollectionId !== compColId) continue;
            compVarByName.set(v.name, v);
            // Find which sys/* variable this comp/* token aliases
            for (const modeId of Object.keys(v.valuesByMode)) {
                const val = v.valuesByMode[modeId];
                if (val && typeof val === "object" && val.type === "VARIABLE_ALIAS") {
                    // Index: sysVarId → Map<prefix, compVar>
                    // prefix = e.g. "comp/badge"
                    const parts = v.name.split("/"); // ["comp","badge","container-color"]
                    const prefix = parts.slice(0, parts.length - 1).join("/");
                    if (!sysVarIdToCompVar.has(val.id)) {
                        sysVarIdToCompVar.set(val.id, new Map());
                    }
                    const prefixMap = sysVarIdToCompVar.get(val.id);
                    const varsForPrefix = prefixMap.get(prefix) || [];
                    varsForPrefix.push(v);
                    prefixMap.set(prefix, varsForPrefix);
                }
            }
        }
    }

    // 3. Map: sysVarName → sysVarId  (covers both M3 Color and any other collection)
    const sysVarNameToId = new Map();
    for (const v of allVars) {
        sysVarNameToId.set(v.name, v.id);
    }

    // 4. Map: styleId → sysVarName AND styleId → raw style name
    const styleIdToSysVarName = new Map();
    const styleIdToName = new Map();
    for (const style of figma.getLocalPaintStyles()) {
        styleIdToName.set(style.id, style.name);
        const sysName = styleNameToSysVar(style.name);
        if (sysName) styleIdToSysVarName.set(style.id, sysName);
    }

    // 5. Map: varId → Variable  (used by Strategy 0 to resolve bound-variable names)
    const allVarsById = new Map();
    for (const v of allVars) allVarsById.set(v.id, v);

    // 6. Map: shapeVarName → Variable  (comp/*-shape FLOAT tokens, for corner-radius binding)
    const shapeVarByName = new Map();
    for (const v of allVars) {
        if (v.name.endsWith("-shape") && v.resolvedType === "FLOAT") {
            shapeVarByName.set(v.name, v);
        }
    }

    // 7. Map: opKey → ref/opacity/* FLOAT variable  ("08" | "10" | "12" | "16" | "38")
    // Pre-built so the paint-opacity pre-check in bindComponentPage can do O(1) lookups
    // instead of calling findVariable() (linear scan) once per node in the hot loop.
    const refOpacityVars = new Map();
    for (const v of allVars) {
        if (v.name.startsWith("ref/opacity/")) {
            refOpacityVars.set(v.name.replace("ref/opacity/", ""), v);
        }
    }

    // 8. Map: Schemes/* variable name → sys/color/* variable name
    // After "Link Ref", Schemes/* aliases ref/palette/* directly -- not via sys/color/*.
    // The sys-match check needs to normalise Schemes/* to sys/color/* names.
    // Build by reversing the known sys/color/* → Schemes/* mapping.
    const SCHEMES_TO_SYS_NAMES = {
        "Schemes/Primary":"sys/color/primary","Schemes/On Primary":"sys/color/on-primary",
        "Schemes/Primary Container":"sys/color/primary-container","Schemes/On Primary Container":"sys/color/on-primary-container",
        "Schemes/Inverse Primary":"sys/color/inverse-primary",
        "Schemes/Primary Fixed":"sys/color/primary-fixed","Schemes/Primary Fixed Dim":"sys/color/primary-fixed-dim",
        "Schemes/On Primary Fixed":"sys/color/on-primary-fixed","Schemes/On Primary Fixed Variant":"sys/color/on-primary-fixed-variant",
        "Schemes/Secondary":"sys/color/secondary","Schemes/On Secondary":"sys/color/on-secondary",
        "Schemes/Secondary Container":"sys/color/secondary-container","Schemes/On Secondary Container":"sys/color/on-secondary-container",
        "Schemes/Secondary Fixed":"sys/color/secondary-fixed","Schemes/Secondary Fixed Dim":"sys/color/secondary-fixed-dim",
        "Schemes/On Secondary Fixed":"sys/color/on-secondary-fixed","Schemes/On Secondary Fixed Variant":"sys/color/on-secondary-fixed-variant",
        "Schemes/Tertiary":"sys/color/tertiary","Schemes/On Tertiary":"sys/color/on-tertiary",
        "Schemes/Tertiary Container":"sys/color/tertiary-container","Schemes/On Tertiary Container":"sys/color/on-tertiary-container",
        "Schemes/Tertiary Fixed":"sys/color/tertiary-fixed","Schemes/Tertiary Fixed Dim":"sys/color/tertiary-fixed-dim",
        "Schemes/On Tertiary Fixed":"sys/color/on-tertiary-fixed","Schemes/On Tertiary Fixed Variant":"sys/color/on-tertiary-fixed-variant",
        "Schemes/Error":"sys/color/error","Schemes/On Error":"sys/color/on-error",
        "Schemes/Error Container":"sys/color/error-container","Schemes/On Error Container":"sys/color/on-error-container",
        "Schemes/Background":"sys/color/background","Schemes/On Background":"sys/color/on-background",
        "Schemes/Surface":"sys/color/surface","Schemes/Surface Dim":"sys/color/surface-dim",
        "Schemes/Surface Bright":"sys/color/surface-bright",
        "Schemes/Surface Container Lowest":"sys/color/surface-container-lowest",
        "Schemes/Surface Container Low":"sys/color/surface-container-low",
        "Schemes/Surface Container":"sys/color/surface-container",
        "Schemes/Surface Container High":"sys/color/surface-container-high",
        "Schemes/Surface Container Highest":"sys/color/surface-container-highest",
        "Schemes/On Surface":"sys/color/on-surface","Schemes/Surface Variant":"sys/color/surface-variant",
        "Schemes/On Surface Variant":"sys/color/on-surface-variant",
        "Schemes/Outline":"sys/color/outline","Schemes/Outline Variant":"sys/color/outline-variant",
        "Schemes/Inverse Surface":"sys/color/inverse-surface","Schemes/Inverse On Surface":"sys/color/inverse-on-surface",
        "Schemes/Shadow":"sys/color/shadow","Schemes/Scrim":"sys/color/scrim",
        "Schemes/Surface Tint":"sys/color/surface-tint",
    };

    return { styleIdToSysVarName, styleIdToName, sysVarIdToCompVar, sysVarNameToId, compVarByName, allVarsById, shapeVarByName, refOpacityVars, schemesToSys: SCHEMES_TO_SYS_NAMES, compColId: compColId || null };
}

/**
 * schemeNameToRole
 * ----------------
 * Maps a variable name (Schemes/*, sys/color/*, or sys/state/*) to a semantic
 * role string used by Strategy 0.
 *
 * Returns one of:
 *   "container"   – node holds a background / container fill
 *   "on-content"  – node holds foreground content (resolved to label/icon by nodeType)
 *   "outline"     – node holds an outline / border
 *   "state-layer" – node holds a state-layer opacity tint  (caller handles suffix)
 *   null          – not a recognised scheme variable
 */
function schemeNameToRole(varName) {
    if (!varName) return null;
    const n = varName.toLowerCase();

    // State-layer variables -- sys/state/* or contains "opacity"
    if (n.startsWith("sys/state/") || n.includes("opacity")) return "state-layer";

    // Normalise to a bare role token, stripping collection prefix
    // "Schemes/On Primary Container" → "on-primary-container"
    // "sys/color/on-primary-container" → "on-primary-container"
    let role = n;
    if (role.startsWith("schemes/"))   role = role.slice("schemes/".length);
    if (role.startsWith("sys/color/")) role = role.slice("sys/color/".length);
    role = role.trim().replace(/\s+/g, "-");

    // ── Container roles ───────────────────────────────────────────────────────
    const CONTAINER = new Set([
        "primary", "secondary", "tertiary", "error",
        "primary-container", "secondary-container", "tertiary-container", "error-container",
        "surface", "surface-dim", "surface-bright",
        "surface-container", "surface-container-low", "surface-container-lowest",
        "surface-container-high", "surface-container-highest",
        "background", "inverse-surface",
        "primary-fixed", "primary-fixed-dim",
        "secondary-fixed", "secondary-fixed-dim",
        "tertiary-fixed", "tertiary-fixed-dim",
        "surface-tint", "surface-variant",
        // Extended semantic roles
        "success", "success-container",
        "warning", "warning-container",
        "positive", "positive-container",
        "negative", "negative-container",
    ]);

    // ── On-content roles (foreground -- TEXT=label, VECTOR=icon) ──────────────
    const ON_CONTENT = new Set([
        "on-primary", "on-secondary", "on-tertiary", "on-error",
        "on-primary-container", "on-secondary-container", "on-tertiary-container", "on-error-container",
        "on-surface", "on-surface-variant", "on-background",
        "on-primary-fixed", "on-primary-fixed-variant",
        "on-secondary-fixed", "on-secondary-fixed-variant",
        "on-tertiary-fixed", "on-tertiary-fixed-variant",
        "inverse-on-surface", "inverse-primary",
        // Extended
        "on-success", "on-success-container",
        "on-warning", "on-warning-container",
        "on-positive", "on-positive-container",
        "on-negative", "on-negative-container",
    ]);

    if (CONTAINER.has(role))   return "container";
    if (ON_CONTENT.has(role))  return "on-content";
    if (role === "outline" || role === "outline-variant") return "outline";

    return null;
}

/**
 * Strategy 0: resolve a comp/* variable from the node's already-bound variable.
 * ---------------------------------------------------------------------------
 * The M3 kit designer already encoded each node's semantic role by applying
 * Schemes/Primary, Schemes/On Primary, etc.  We read that binding, map it to
 * a role (container / label / icon / outline), and build the correct comp/*
 * token name -- without needing a style match or layer-name inference.
 *
 * Priority over Strategies 1 & 2:
 *   • More reliable -- bound variable is ground-truth, not a heuristic
 *   • Handles nodes with no fillStyleId (M3 kit uses variables, not styles)
 *   • Falls through (returns null) for state-layer nodes, unrecognised vars,
 *     and nodes that don't yet have a variable bound
 */
function resolveVariableFromBoundVar(node, field, prefix, caches, nodeType, variantProps) {
    try {
        const { compVarByName, allVarsById } = caches;

        // Skip non-icon INSTANCE nodes -- avatars, favicons, branded icons etc.
        // are design elements whose fills should never be overridden by comp tokens.
        // Only INSTANCE nodes explicitly named "icon" (icon components) are allowed.
        if (nodeType === "INSTANCE") {
            const nLow = (node.name || "").toLowerCase();
            const isIconInst = nLow === "icon" || nLow === "icon (selected)" ||
                (nLow.includes("icon") && nLow.length <= 20);
            if (!isIconInst) return null;
        }

        // ── 1. Read the bound variable from the first SOLID paint ────────────
        const boundVars = node.boundVariables;
        if (!boundVars) return null;
        const fieldBindings = boundVars[field]; // "fills" or "strokes"
        if (!Array.isArray(fieldBindings) || fieldBindings.length === 0) return null;
        const binding = fieldBindings[0];
        if (!binding || binding.type !== "VARIABLE_ALIAS" || !binding.id) return null;

        // ── 2. Resolve variable object (from cache -- no API call) ────────────
        let resolvedVar = allVarsById.get(binding.id);
        if (!resolvedVar) return null;

        // ── 3. If already a comp/* token, return it directly ─────────────────
        //    (node was bound in a previous run -- re-bind to confirm freshness)
        if (resolvedVar.name.startsWith("comp/")) {
            return compVarByName.get(resolvedVar.name) || null;
        }

        // ── 4. Walk alias chain (max 4 hops) to reach a Schemes/* or sys/* var ─
        //    comp/*  →  sys/color/*  →  ref/palette/*  … we want the sys level.
        let varName = resolvedVar.name;
        let depth = 0;
        while (depth < 4) {
            const n = resolvedVar.name;
            if (n.startsWith("Schemes/") || n.startsWith("sys/color/") || n.startsWith("sys/state/")) {
                varName = n;
                break;
            }
            // Follow alias one level
            const modeIds = Object.keys(resolvedVar.valuesByMode);
            if (!modeIds.length) break;
            const val = resolvedVar.valuesByMode[modeIds[0]];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") break;
            const next = allVarsById.get(val.id);
            if (!next) break;
            resolvedVar = next;
            depth++;
        }
        if (!varName) return null;

        // ── 5. Map variable name → semantic role ─────────────────────────────
        const role = schemeNameToRole(varName);
        if (!role) return null;

        // State-layer nodes: Strategy 0 does not handle these.
        // They are reliably handled by inferTokenSuffix + Strategy 2.
        if (role === "state-layer") return null;

        // ── 6. Resolve suffix from role + varName + node type + variant state ──
        const isText   = nodeType === "TEXT";
        // Include INSTANCE nodes named "icon" -- M3 kit wraps icon vectors in instances
        const isIconInst = nodeType === "INSTANCE" &&
            (n === "icon" || n === "icon (selected)" ||
             (n.includes("icon") && n.length <= 20));
        const isVector = nodeType === "VECTOR" || nodeType === "BOOLEAN_OPERATION" || isIconInst;
        const variantState  = (variantProps && variantProps["State"]) ? variantProps["State"].toLowerCase() : null;
        const isDisabled    = variantState === "disabled";
        const isSelected    = (variantProps && variantProps["Selected"] === "True");

        // Detect specific color role from the actual varName
        // e.g. sys/color/error → colorRole = "error"
        //      sys/color/on-error → colorRole = "on-error"
        const bareRole = varName.replace(/^schemes\//i, "")
                                .replace(/^sys\/color\//i, "")
                                .toLowerCase().trim();

        // Error-specific suffix -- error state uses dedicated error-* tokens
        const isErrorRole   = bareRole === "error" || bareRole === "on-error";
        const isSelectedRole = bareRole.includes("secondary-container") || bareRole.includes("on-secondary-container");

        let suffix = null;

        if (role === "container") {
            if (isDisabled) {
                suffix = "disabled-container-color";
            } else if (isErrorRole) {
                // error fill → error-container-color (e.g. comp/checkbox/error-container-color)
                suffix = "error-container-color";
            } else if (isSelected || isSelectedRole) {
                // Try selected-container-color first, fall back to container-color
                const selName = `${prefix}/selected-container-color`;
                if (compVarByName.get(selName)) {
                    suffix = "selected-container-color";
                } else {
                    suffix = "container-color";
                }
            } else {
                suffix = "container-color";
            }
        } else if (role === "on-content") {
            // FRAME or RECTANGLE with an "on-*" color binding can be a state-layer overlay
            // (M3 uses the same on-* color for state layers at low opacity and for label
            // content at full opacity). We cannot safely assign label-color without first
            // checking paint opacity. Return null here so the caller (bindComponentPage)
            // falls through to the paint-opacity pre-check, which handles this correctly.
            if (nodeType === "FRAME" || nodeType === "RECTANGLE") return null;
            if (isText) {
                if (isDisabled) suffix = "disabled-label-color";
                else if (isErrorRole) suffix = "error-label-color";
                else if (isSelected || isSelectedRole) {
                    const selName = `${prefix}/selected-label-color`;
                    suffix = compVarByName.get(selName) ? "selected-label-color" : "label-color";
                } else suffix = "label-color";
            } else if (isVector) {
                if (isDisabled) suffix = "disabled-icon-color";
                else if (isErrorRole) suffix = "error-icon-color";
                else if (isSelected || isSelectedRole) {
                    const selName = `${prefix}/selected-icon-color`;
                    suffix = compVarByName.get(selName) ? "selected-icon-color" : "icon-color";
                } else suffix = "icon-color";
            } else {
                suffix = isDisabled ? "disabled-label-color"
                       : isErrorRole ? "error-label-color"
                       : "label-color";
            }
        } else if (role === "outline") {
            suffix = isErrorRole ? "error-outline-color" : "outline-color";
        }

        if (!suffix) return null;

        // ── 7. Look up comp/* token -- try exact, then fall back gracefully ────
        const exactName = `${prefix}/${suffix}`;
        const exactVar = compVarByName.get(exactName);
        if (exactVar) return exactVar;

        // If the error-specific token doesn't exist for this component,
        // fall back to the generic equivalent so binding still works
        if (isErrorRole && role === "container") {
            return compVarByName.get(`${prefix}/container-color`) || null;
        }
        if (isErrorRole && role === "on-content") {
            const fallback = isText ? "label-color" : "icon-color";
            return compVarByName.get(`${prefix}/${fallback}`) || null;
        }
        return null;

    } catch (_) {
        return null;
    }
}

/**
 * Given a node + field, look up the comp/* variable via the applied style.
 * Uses ONLY pre-built Maps -- zero Figma API calls.
 */
function resolveVariableFromStyle(node, field, prefix, suffix, caches) {
    const { styleIdToSysVarName, sysVarIdToCompVar, sysVarNameToId } = caches;
    try {
        const styleIdField = field === "fills" ? "fillStyleId" : "strokeStyleId";
        const styleId = node[styleIdField];
        if (!styleId || typeof styleId !== "string") return null;
        const sysVarName = styleIdToSysVarName.get(styleId);
        if (!sysVarName) return null;
        const sysVarId = sysVarNameToId.get(sysVarName);
        if (!sysVarId) return null;
        const prefixMap = sysVarIdToCompVar.get(sysVarId);
        if (!prefixMap) return null;
        // Try exact prefix first, then any prefix that starts with the same component
        const pickCandidate = (candidates) => {
            if (!candidates || candidates.length === 0)
                return null;
            if (suffix) {
                const exact = candidates.find((candidate) => candidate.name === `${prefix}/${suffix}`);
                if (exact)
                    return exact;
            }
            return candidates[0];
        };
        if (prefixMap.has(prefix))
            return pickCandidate(prefixMap.get(prefix));
        // Fuzzy: find best match where comp var prefix starts with our prefix
        for (const [p, candidates] of prefixMap) {
            if (p.startsWith(prefix))
                return pickCandidate(candidates);
        }
        return null;
    } catch (_) {
        return null;
    }
}


/**
 * inferShapeSuffix
 * ----------------
 * Given a node name + component prefix, return the comp/* shape token suffix
 * that should be bound to the node's cornerRadius.
 *
 * Most components have a single "container-shape" token.
 * Some have sub-variants (e.g. button/filled/round vs button/filled/square).
 * The prefix already encodes the variant, so we just need the suffix.
 *
 * Returns null if no shape token applies to this node.
 */
function inferShapeSuffix(node, prefix, component) {
    // Only FRAME and COMPONENT nodes have a bindable cornerRadius in M3 kit
    if (node.type !== "FRAME" && node.type !== "COMPONENT" && node.type !== "RECTANGLE") {
        return null;
    }
    // Must have a numeric (non-mixed) cornerRadius
    if (typeof node.cornerRadius !== "number") return null;

    const n = node.name.toLowerCase().trim();
    const isRoot = (node === component);

    // Buttons with round/square sub-variants -- shape token is on the root container
    if (isRoot) {
        // Sub-variant prefixes already encode round/square (e.g. comp/button/filled/round)
        if (prefix.endsWith("/round") || prefix.endsWith("/square")) {
            return "container-shape";
        }
        // Segmented button / connected button group:
        // Check Type variant property for Round vs Square
        if (prefix === "comp/segmented-button" && component.variantProperties) {
            const vp = component.variantProperties;
            const typeVal = ((vp["Type"] || vp["Shape"] || vp["Style"] || "") + "").toLowerCase();
            // Round type already handled by comp/segmented-button/container-shape = corner/full
            // Square type needs corner/medium -- but we only have one shape token
            // Both use the same container-shape token, visual difference from corner radius value
            return "container-shape";
        }
        return "container-shape";
    }

    // Named container / background nodes deeper in the tree
    const containerNames = ["container", "background", "surface", "fill", "content", "track", "handle", "thumb"];
    for (var i = 0; i < containerNames.length; i++) {
        if (n === containerNames[i] || n === containerNames[i] + " shape" || n.startsWith(containerNames[i] + " ")) {
            return "container-shape";
        }
    }

    // Indicator shapes (nav bar/rail active indicator)
    if (n.includes("indicator") && !n.includes("stop")) return "indicator-shape";

    return null;
}

/**
 * bindShapeForComponent
 * ----------------------
 * Walks the component tree and binds cornerRadius → comp/*-shape FLOAT tokens.
 * Called once per component, after the fill/stroke binding pass.
 *
 * Figma supports binding FLOAT variables to individual corner properties:
 *   node.setBoundVariable("topLeftRadius",     variable)
 *   node.setBoundVariable("topRightRadius",    variable)
 *   node.setBoundVariable("bottomLeftRadius",  variable)
 *   node.setBoundVariable("bottomRightRadius", variable)
 *   node.setBoundVariable("cornerRadius",      variable)  ← uniform (preferred)
 *
 * We use "cornerRadius" first (uniform), falling back to the four individual
 * properties only when the node has mixed radii (cornerRadius === figma.mixed).
 */
function bindShapeForComponent(component, prefix, caches, dryRun, report, pageName) {
    const { shapeVarByName, compVarByName } = caches;
    const nodes = [component].concat(component.findAll(function(n) {
        return n.type === "FRAME" || n.type === "COMPONENT" || n.type === "RECTANGLE";
    }));

    for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        var shapeSuffix = inferShapeSuffix(node, prefix, component);
        if (!shapeSuffix) continue;

        var tokenName = prefix + "/" + shapeSuffix;
        var shapeVar = shapeVarByName.get(tokenName) || compVarByName.get(tokenName) || findBindableVariable(tokenName);
        if (!shapeVar) continue;

        var baseName = (node === component) ? component.name : (component.name + "/" + node.name);

        try {
            if (!dryRun) {
                // Figma only supports binding individual corner radius properties --
                // "cornerRadius" as a uniform field is NOT bindable via setBoundVariable.
                // We must always bind all four corners explicitly.
                var bound = false;
                try { node.setBoundVariable("topLeftRadius",     shapeVar); bound = true; } catch (_tl) {}
                try { node.setBoundVariable("topRightRadius",    shapeVar); bound = true; } catch (_tr) {}
                try { node.setBoundVariable("bottomLeftRadius",  shapeVar); bound = true; } catch (_bl) {}
                try { node.setBoundVariable("bottomRightRadius", shapeVar); bound = true; } catch (_br) {}
                if (!bound) continue;
            }
            report.bound.push({ page: pageName, node: baseName, to: tokenName });
        } catch (error) {
            report.errors.push(pageName + "/" + baseName + ": " + String(error));
        }
    }
}

// Components that bind directly to sys/color/* (no comp/* intermediary).
// These match the M3 spec -- comp tokens are only defined where Flutter ThemeData
// has explicit component-level overrides. Everything else uses sys tokens directly.
const SYS_DIRECT_COMPONENTS = new Set([
    "comp/bottom-app-bar",
    "comp/bottom-sheet",
    "comp/carousel",
    "comp/context-menu",
    "comp/date-picker",
    "comp/divider",
    "comp/dropdown-menu",
    "comp/fab-menu",
    "comp/list/item",
    "comp/menu",
    "comp/side-sheet",
    "comp/split-button",  // split button -- multi-style, no M3 comp tokens
    "comp/time-picker",
    "comp/toolbar",
    "comp/top-app-bar",
]);

function isSysDirect(prefix) {
    if (!prefix) return false;
    // Check exact match or parent prefix match
    if (SYS_DIRECT_COMPONENTS.has(prefix)) return true;
    for (const p of SYS_DIRECT_COMPONENTS) {
        if (prefix.startsWith(p + "/") || prefix.startsWith(p)) return true;
    }
    return false;
}

/**
 * bindComponentPage
 * -----------------
 * Simple, reliable binding based on existing sys/* token on the node.
 *
 * Algorithm for each node (state-layer/ripple always skipped):
 *   1. Read the node's existing variable binding → walk to sys/color/* or Schemes/*
 *   2. Normalise Schemes/* → sys/color/* name
 *   3. Find comp/* token(s) for this prefix that alias that same sys/* name
 *   4. If multiple candidates: pick by node type + variant state
 *   5. Bind node fill/stroke to the matched comp/* token
 *
 * Nodes with no existing binding are left unchanged.
 */
async function bindComponentPage(pageId, dryRun) {
    const page = figma.getNodeById(pageId);
    const report = { bound: [], skipped: [], errors: [] };
    const skip = (pg, nd, reason) => report.skipped.push({ page: pg, node: nd, reason });
    if (!page || page.type !== "PAGE") { report.errors.push("Page " + pageId + " not found"); return report; }

    invalidateVarCache();
    const allVars = figma.variables.getLocalVariables();
    const allVarsById = new Map();
    for (const v of allVars) allVarsById.set(v.id, v);

    const compCol = getCollection("Component Tokens");
    if (!compCol) { report.errors.push("Component Tokens not found -- run Generate first"); return report; }

    // Schemes/* → sys/color/* normalisation
    const SCHEMES_TO_SYS = {
        "Schemes/Primary":"sys/color/primary","Schemes/On Primary":"sys/color/on-primary",
        "Schemes/Primary Container":"sys/color/primary-container","Schemes/On Primary Container":"sys/color/on-primary-container",
        "Schemes/Inverse Primary":"sys/color/inverse-primary",
        "Schemes/Primary Fixed":"sys/color/primary-fixed","Schemes/Primary Fixed Dim":"sys/color/primary-fixed-dim",
        "Schemes/On Primary Fixed":"sys/color/on-primary-fixed","Schemes/On Primary Fixed Variant":"sys/color/on-primary-fixed-variant",
        "Schemes/Secondary":"sys/color/secondary","Schemes/On Secondary":"sys/color/on-secondary",
        "Schemes/Secondary Container":"sys/color/secondary-container","Schemes/On Secondary Container":"sys/color/on-secondary-container",
        "Schemes/Secondary Fixed":"sys/color/secondary-fixed","Schemes/Secondary Fixed Dim":"sys/color/secondary-fixed-dim",
        "Schemes/On Secondary Fixed":"sys/color/on-secondary-fixed","Schemes/On Secondary Fixed Variant":"sys/color/on-secondary-fixed-variant",
        "Schemes/Tertiary":"sys/color/tertiary","Schemes/On Tertiary":"sys/color/on-tertiary",
        "Schemes/Tertiary Container":"sys/color/tertiary-container","Schemes/On Tertiary Container":"sys/color/on-tertiary-container",
        "Schemes/Tertiary Fixed":"sys/color/tertiary-fixed","Schemes/Tertiary Fixed Dim":"sys/color/tertiary-fixed-dim",
        "Schemes/On Tertiary Fixed":"sys/color/on-tertiary-fixed","Schemes/On Tertiary Fixed Variant":"sys/color/on-tertiary-fixed-variant",
        "Schemes/Error":"sys/color/error","Schemes/On Error":"sys/color/on-error",
        "Schemes/Error Container":"sys/color/error-container","Schemes/On Error Container":"sys/color/on-error-container",
        "Schemes/Background":"sys/color/background","Schemes/On Background":"sys/color/on-background",
        "Schemes/Surface":"sys/color/surface","Schemes/Surface Dim":"sys/color/surface-dim",
        "Schemes/Surface Bright":"sys/color/surface-bright",
        "Schemes/Surface Container Lowest":"sys/color/surface-container-lowest",
        "Schemes/Surface Container Low":"sys/color/surface-container-low",
        "Schemes/Surface Container":"sys/color/surface-container",
        "Schemes/Surface Container High":"sys/color/surface-container-high",
        "Schemes/Surface Container Highest":"sys/color/surface-container-highest",
        "Schemes/On Surface":"sys/color/on-surface","Schemes/Surface Variant":"sys/color/surface-variant",
        "Schemes/On Surface Variant":"sys/color/on-surface-variant",
        "Schemes/Outline":"sys/color/outline","Schemes/Outline Variant":"sys/color/outline-variant",
        "Schemes/Inverse Surface":"sys/color/inverse-surface","Schemes/Inverse On Surface":"sys/color/inverse-on-surface",
        "Schemes/Shadow":"sys/color/shadow","Schemes/Scrim":"sys/color/scrim",
        "Schemes/Surface Tint":"sys/color/surface-tint",
    };

    // Walk alias chain → sys/* or Schemes/* name, normalised to sys/color/*
    function getSysName(varId) {
        let v = allVarsById.get(varId);
        for (let d = 0; v && d < 8; d++) {
            const n = v.name;
            if (n.startsWith("sys/")) return n;
            if (n.startsWith("Schemes/")) return SCHEMES_TO_SYS[n] || n;
            const mId = Object.keys(v.valuesByMode)[0];
            if (!mId) break;
            const val = v.valuesByMode[mId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") break;
            v = allVarsById.get(val.id);
        }
        return null;
    }

    // Build comp/* token index: compTokenName → sysName it aliases
    const compVarList = allVars.filter(function(v) { return v.variableCollectionId === compCol.id && v.resolvedType === "COLOR"; });
    const compVarBySysAndPrefix = new Map(); // "prefix|sysName" → [compVar, ...]
    const compVarByName = new Map();
    for (const cv of compVarList) {
        compVarByName.set(cv.name, cv);
        const mId = Object.keys(cv.valuesByMode)[0];
        if (!mId) continue;
        const val = cv.valuesByMode[mId];
        if (!val || val.type !== "VARIABLE_ALIAS") continue;
        const sysName = getSysName(val.id);
        if (!sysName) continue;
        // Extract prefix: everything except the last segment
        const parts = cv.name.split("/");
        const prefix = parts.slice(0, -1).join("/");
        const key = prefix + "|" + sysName;
        if (!compVarBySysAndPrefix.has(key)) compVarBySysAndPrefix.set(key, []);
        compVarBySysAndPrefix.get(key).push(cv);
    }

    // Shape binding caches
    const shapeVarByName = new Map();
    for (const v of allVars) {
        if (v.name.endsWith("-shape") && v.resolvedType === "FLOAT") shapeVarByName.set(v.name, v);
    }
    const styleIdToName = new Map();
    const styleIdToSysVarName = new Map();
    for (const style of figma.getLocalPaintStyles()) {
        styleIdToName.set(style.id, style.name);
        const sn = styleNameToSysVar(style.name);
        if (sn) styleIdToSysVarName.set(style.id, sn);
    }
    const sysVarNameToId = new Map();
    for (const v of allVars) sysVarNameToId.set(v.name, v.id);

    const caches = { allVarsById, compVarByName, shapeVarByName, styleIdToName, styleIdToSysVarName, sysVarNameToId, compColId: compCol.id };

    // Pick best comp/* token from candidates based on node type + variant state
    function pickCandidate(candidates, node, variantProps, isStroke) {
        if (candidates.length === 1) return candidates[0];
        const vp = variantProps || {};
        const state = ((vp["State"] || vp["state"]) || "").toLowerCase();
        const sel   = (vp["Selected"] || vp["selected"] || vp["Checked"] || "");
        const isDisabled = state === "disabled";
        const isSelected = sel === "True" || sel === "true" || state === "selected";
        const nLow = node.name.toLowerCase();
        const isIconInst = node.type === "INSTANCE" && (nLow === "icon" || nLow === "icon (selected)" || (nLow.includes("icon") && nLow.length <= 20));
        const isIcon = node.type === "VECTOR" || node.type === "BOOLEAN_OPERATION" || isIconInst;
        const isText = node.type === "TEXT";

        // Build preferred suffix
        let preferred = "";
        if (isStroke) {
            if (isDisabled) preferred = sel === "False" ? "disabled-unselected-outline-color" : "disabled-outline-color";
            else if (sel === "False" || sel === "false") preferred = "unselected-outline-color";
            else preferred = "outline-color";
        } else if (isText) {
            if (isDisabled) preferred = "disabled-label-color";
            else if (isSelected) preferred = "selected-label-color";
            else preferred = "label-color";
        } else if (isIcon) {
            if (isDisabled) preferred = "disabled-icon-color";
            else if (isSelected) preferred = "selected-icon-color";
            else preferred = "icon-color";
        } else {
            if (isDisabled) preferred = "disabled-container-color";
            else if (isSelected) preferred = "selected-container-color";
            else preferred = "container-color";
        }
        const exact = candidates.find(function(c) { return c.name.endsWith("/" + preferred); });
        return exact || candidates[0];
    }

    const components = getComponentNodesForPage(page);
    const BATCH_SIZE = 150;
    let processed = 0;

    for (let batchStart = 0; batchStart < components.length; batchStart += BATCH_SIZE) {
        const pct = Math.round((batchStart / components.length) * 95);
        post("progress", {
            text: "Binding " + (batchStart+1) + "\u2013" + Math.min(batchStart+BATCH_SIZE, components.length) +
                  " of " + components.length + " in " + page.name + "\u2026", pct
        });
        await new Promise(function(r) { setTimeout(r, 0); });

        const batchEnd = Math.min(batchStart + BATCH_SIZE, components.length);
        for (let ci = batchStart; ci < batchEnd; ci++) {
            const component = components[ci];
            const prefix = inferPrefixForComponent(component);
            if (!prefix) { skip(page.name, component.name, "no-prefix"); continue; }

            // Shape pass
            bindShapeForComponent(component, prefix, caches, dryRun, report, page.name);

            const variantProps = (typeof component.variantProperties === "object" && component.variantProperties !== null)
                ? component.variantProperties : null;
            const nodes = [component, ...component.findAll(function(n) { return "fills" in n || "strokes" in n; })];

            for (let ni = 0; ni < nodes.length; ni++) {
                const node = nodes[ni];
                processed++;
                const nodeName = node === component ? component.name : node.name;
                const baseName = node === component ? component.name : component.name + "/" + node.name;

                // Never touch state-layer or ripple nodes
                const nLow = nodeName.toLowerCase().trim();
                if (nLow === "state-layer" || nLow === "state layer" || nLow === "ripple" ||
                    nLow.startsWith("state-layer") || nLow.startsWith("state layer")) continue;

                for (let fi = 0; fi < 2; fi++) {
                    const isStroke = fi === 1;
                    const field = isStroke ? "strokes" : "fills";
                    const paintArr = node[field];
                    if (!Array.isArray(paintArr) || !paintArr.some(function(p) { return p.type === "SOLID"; })) continue;

                    // Skip annotation strokes (no style, no variable binding)
                    if (isStroke) {
                        const hasSid = node.strokeStyleId && node.strokeStyleId !== "";
                        const hasBv  = node.boundVariables && node.boundVariables.strokes && node.boundVariables.strokes.length;
                        if (!hasSid && !hasBv) continue;
                    }

                    // Get the node's current sys/* binding
                    let nodeSysName = null;
                    const bv = node.boundVariables && node.boundVariables[field];
                    if (bv && bv.length) {
                        nodeSysName = getSysName(bv[0].id);
                    }
                    // Fall back to paint style
                    if (!nodeSysName) {
                        const sid = node[isStroke ? "strokeStyleId" : "fillStyleId"];
                        if (sid) {
                            const sn = styleIdToSysVarName.get(sid);
                            if (sn) nodeSysName = sn;
                        }
                    }
                    if (!nodeSysName) { skip(page.name, baseName, "no-sys-binding"); continue; }

                    // Find matching comp/* token(s)
                    const key = prefix + "|" + nodeSysName;
                    const candidates = compVarBySysAndPrefix.get(key);
                    if (!candidates || !candidates.length) {
                        skip(page.name, baseName, "no-comp-token");
                        continue;
                    }

                    const compVar = pickCandidate(candidates, node, variantProps, isStroke);

                    try {
                        if (!dryRun) {
                            const changed = bindPaintArray(node, field, compVar);
                            if (!changed) { skip(page.name, baseName, "bind-noop"); continue; }
                        }
                        report.bound.push({ page: page.name, node: baseName, to: compVar.name });
                    } catch (e) {
                        report.errors.push(page.name + "/" + baseName + ": " + String(e));
                    }
                }
            }
        }
    }

    post("progress", { text: "Processed " + processed + " nodes in " + page.name, pct: 100 });
    return report;
}
function scanCurrentFile() {
    const items = [];
    for (const style of figma.getLocalPaintStyles()) {
        const firstPaint = style.paints.find((paint) => paint.type === "SOLID");
        if (firstPaint) {
            items.push({
                kind: "color",
                name: style.name,
                value: rgbToHex(firstPaint.color.r * 255, firstPaint.color.g * 255, firstPaint.color.b * 255),
            });
        }
    }
    for (const style of figma.getLocalTextStyles()) {
        const lineHeight = style.lineHeight && "value" in style.lineHeight ? String(style.lineHeight.value) : "auto";
        items.push({
            kind: "text",
            name: style.name,
            value: `${style.fontName.family} ${style.fontSize}/${lineHeight}`,
        });
    }
    for (const collection of figma.variables.getLocalVariableCollections()) {
        if (collection.name.includes("M3") || collection.name.includes("Ref") || collection.name.includes("Component")) {
            items.push({
                kind: "collection",
                name: collection.name,
                value: `${collection.variableIds.length} vars`,
            });
        }
    }
    post("scanResult", { items });
}
function validateTokens() {
    const lines = [];
    const collections = figma.variables.getLocalVariableCollections();
    const vars = getLocalVariables();
    const byName = (name) => vars.find((v) => v.name === name);
    const compCol = collections.find((c) => c.name === "Component Tokens");
    const colorCol = collections.find((c) => c.name === "M3 Color");
    const refCol = collections.find((c) => c.name === "Ref Tokens");
    if (compCol)
        lines.push("OK: Collection `Component Tokens` exists");
    else
        lines.push("ERR: Collection `Component Tokens` missing -- run Generate");
    if (colorCol)
        lines.push("OK: Collection `M3 Color` exists (Light + Dark modes)");
    else
        lines.push("ERR: Collection `M3 Color` missing -- run Generate");
    if (refCol)
        lines.push("OK: Collection `Ref Tokens` exists");
    else
        lines.push("WARN: Collection `Ref Tokens` missing");
    if (colorCol) {
        if (colorCol.modes.length >= 2)
            lines.push("OK: `M3 Color` has Light + Dark modes");
        else
            lines.push("WARN: `M3 Color` has only 1 mode -- should have Light + Dark");
    }
    const required = [
        "comp/button/filled/container-color",
        "comp/button/filled/label-color",
        "comp/button/filled/hover-state-layer-color",
        "comp/fab/primary-container/container-color",
        "comp/fab/primary-container/icon-color",
        "comp/card/elevated/container-color",
        "comp/chip/assist/container-color",
        "sys/color/primary",
        "sys/color/on-primary",
        "sys/color/surface",
    ];
    for (const name of required) {
        if (byName(name))
            lines.push(`OK: \`${name}\` exists`);
        else
            lines.push(`WARN: Expected token \`${name}\` not found -- run Generate`);
    }
    const compVars = compCol ? vars.filter((v) => v.variableCollectionId === compCol.id) : [];
    lines.push(`OK: ${compVars.length} component tokens found`);
    // Only COLOR tokens are required to be aliases -- STRING tokens (label-text-style,
    // input-text-style, etc.) and FLOAT tokens (elevation, shape) legitimately hold
    // raw values and must NOT be flagged as "hardcoded color value".
    const colorCompVars = compVars.filter((v) => v.resolvedType === "COLOR");
    let brokenAliases = 0;
    for (const variable of colorCompVars) {
        const value = variable.valuesByMode[compCol.modes[0].modeId];
        if (!value || typeof value !== "object" || !("type" in value) || value.type !== "VARIABLE_ALIAS") {
            lines.push(`WARN: Token \`${variable.name}\` has a hardcoded color value instead of an alias`);
            continue;
        }
        const target = vars.find((candidate) => candidate.id === value.id);
        if (!target) {
            brokenAliases += 1;
            lines.push(`ERR: Token \`${variable.name}\` has a broken alias (target variable deleted)`);
            continue;
        }
        if (!target.name.startsWith("sys/") && !target.name.startsWith("Schemes/")) {
            lines.push(`ERR: Token \`${variable.name}\` aliases \`${target.name}\` -- should alias sys/* or Schemes/*`);
        }
    }
    if (brokenAliases === 0) {
        lines.push("OK: All component color token aliases follow M3 three-tier structure");
    }
    // Report counts for non-color token types (informational, not errors)
    const stringCount = compVars.filter((v) => v.resolvedType === "STRING").length;
    const floatCount  = compVars.filter((v) => v.resolvedType === "FLOAT").length;
    if (stringCount > 0) lines.push(`OK: ${stringCount} typography tokens (STRING -- raw values by design)`);
    if (floatCount  > 0) lines.push(`OK: ${floatCount} shape/elevation tokens (FLOAT -- raw values by design)`);
    post("scriptResult", { scriptId: "validate", success: true, log: lines });
}
async function migrateShapeKitToSys() {
    const kitCol = findKitShapeCollection();
    const sysCol = getCollection("M3 Kit") || getCollection("M3 Sys");
    if (!kitCol) return { error: "Shape collection not found" };
    if (!sysCol) return { error: "M3 Kit collection not found -- run Generate (Shape) first" };

    invalidateVarCache();
    const allVars = figma.variables.getLocalVariables();

    // Map: Shape kit var id -> sys/shape/* variable in M3 Sys
    const kitIdToSysVar = new Map();
    for (const v of allVars) {
        if (v.variableCollectionId !== kitCol.id) continue;
        const m = v.name.match(/^Corner\/(.+)$/i);
        if (!m) continue;
        const tier = m[1].toLowerCase().replace(/\s+/g, "-");
        const sysName = "sys/shape/corner/" + tier;
        const sysVar = allVars.find(sv =>
            sv.variableCollectionId === sysCol.id && sv.name === sysName
        );
        if (sysVar) kitIdToSysVar.set(v.id, sysVar);
    }

    // Step 1: re-alias any variable aliasing Shape/Corner/* -> sys/shape/*
    let realiased = 0;
    for (const v of allVars) {
        if (v.variableCollectionId === kitCol.id) continue;
        for (const modeId of Object.keys(v.valuesByMode)) {
            const val = v.valuesByMode[modeId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") continue;
            const sysVar = kitIdToSysVar.get(val.id);
            if (!sysVar) continue;
            try { v.setValueForMode(modeId, aliasOf(sysVar)); realiased++; } catch (_) {}
        }
    }

    // Step 2: rebind cornerRadius on all nodes to sys/shape/*
    await Promise.all(["Material Symbols Outlined","Material Icons"].map(f =>
        figma.loadFontAsync({ family: f, style: "Regular" }).catch(() => {})
    ));
    let rebound = 0;
    const cornerProps = ["topLeftRadius","topRightRadius","bottomLeftRadius","bottomRightRadius"];
    for (const page of figma.root.children) {
        const nodes = page.findAll(n => n.boundVariables && Object.keys(n.boundVariables).length > 0);
        for (const node of nodes) {
            const bv = node.boundVariables;
            if (!bv) continue;
            for (const prop of cornerProps) {
                const binding = bv[prop];
                if (!binding || binding.type !== "VARIABLE_ALIAS") continue;
                const sysVar = kitIdToSysVar.get(binding.id);
                if (!sysVar) continue;
                try { node.setBoundVariable(prop, sysVar); rebound++; } catch (_) {}
            }
        }
    }

    // Step 3: delete Shape collection
    let deleted = false;
    try {
        const kitVars = figma.variables.getLocalVariables()
            .filter(v => v.variableCollectionId === kitCol.id);
        for (const v of kitVars) { try { v.remove(); } catch (_) {} }
        const remaining = figma.variables.getLocalVariables()
            .filter(v => v.variableCollectionId === kitCol.id);
        if (remaining.length === 0) { kitCol.remove(); deleted = true; }
        invalidateVarCache();
    } catch (_) {}

    return { realiased, rebound, deleted };
}

/**
 * consolidateKitCollections
 * -------------------------
 * Merges Font theme, Shape, and Typescale into a single "M3 Kit" collection.
 * This cleans up the variable panel -- one kit collection instead of three.
 *
 * Algorithm:
 *   1. Create "M3 Kit" collection with a single "Baseline" mode.
 *   2. For each source collection (Font theme, Shape, Typescale):
 *      a. Copy every variable into M3 Kit preserving name, type, and raw value.
 *      b. Build a map: old var id -> new M3 Kit var.
 *   3. Re-alias all variables in ALL collections that aliased any source var
 *      to point to the corresponding M3 Kit var instead.
 *   4. Delete source collections (vars then collection).
 *
 * After this runs, findKitShapeCollection / findKitTypescaleCollection /
 * findKitFontThemeCollection all return "M3 Kit".
 *
 * Returns { moved, realiased, deleted }.
 */
async function consolidateKitCollections() {
    invalidateVarCache();
    const allCols = figma.variables.getLocalVariableCollections();

    // Collect source collections that exist
    const sourceCols = [];
    for (const col of allCols) {
        if (col.name === "Font theme" || col.name === "Font Theme" ||
            col.name.toLowerCase().includes("font theme") ||
            col.name === "Shape" ||
            col.name === "Typescale" || col.name === "sys type" ||
            col.name.toLowerCase().includes("typescale")) {
            // Don't include already-consolidated or plugin-created collections
            if (col.name !== "M3 Kit" && col.name !== "M3 Typescale" &&
                col.name !== "M3 Shape" && col.name !== "M3 Sys" && col.name !== "Ref Tokens" && col.name !== "M3 Color" && col.name !== "Component Tokens") {
                sourceCols.push(col);
            }
        }
    }
    if (sourceCols.length === 0) {
        return { error: "No kit collections found (Font theme / Shape / Typescale)" };
    }

    // Get or create M3 Kit collection
    let m3KitCol = allCols.find(c => c.name === "M3 Kit") || null;
    if (!m3KitCol) {
        m3KitCol = figma.variables.createVariableCollection("M3 Kit");
    }
    // Ensure single mode named "Baseline"
    if (m3KitCol.modes.length === 0) {
        // Should always have at least one mode
    } else if (m3KitCol.modes[0].name !== "Baseline") {
        try { m3KitCol.renameMode(m3KitCol.modes[0].modeId, "Baseline"); } catch (_) {}
    }
    const kitModeId = m3KitCol.modes[0].modeId;

    invalidateVarCache();
    const allVars = figma.variables.getLocalVariables();

    // Build set of source collection IDs
    const sourceColIds = new Set(sourceCols.map(c => c.id));

    // Map: old var id -> new M3 Kit variable
    const oldIdToNew = new Map();
    let moved = 0;

    for (const col of sourceCols) {
        const colVars = allVars.filter(v => v.variableCollectionId === col.id);
        for (const v of colVars) {
            // Check if variable with same name already exists in M3 Kit
            let newVar = allVars.find(nv =>
                nv.variableCollectionId === m3KitCol.id && nv.name === v.name
            );
            if (!newVar) {
                try {
                    newVar = figma.variables.createVariable(v.name, m3KitCol, v.resolvedType);
                    if (_varCache) _varCache.push(newVar);
                } catch (_) { continue; }
            }

            // Copy raw value (first mode only -- source cols are single-mode)
            const srcModeIds = Object.keys(v.valuesByMode);
            if (srcModeIds.length) {
                const val = v.valuesByMode[srcModeIds[0]];
                // Copy raw value -- skip if it's an alias (we'll fix those separately)
                if (val && typeof val !== "object" || (val && typeof val === "object" && val.type !== "VARIABLE_ALIAS")) {
                    try { newVar.setValueForMode(kitModeId, val); } catch (_) {}
                } else if (val && typeof val === "object" && val.type === "VARIABLE_ALIAS") {
                    // It's an alias -- copy the alias reference but update target if needed
                    try { newVar.setValueForMode(kitModeId, val); } catch (_) {}
                }
            }

            // Copy code syntax if available
            try {
                if (v.codeSyntax && v.codeSyntax.WEB)    newVar.setVariableCodeSyntax("WEB", v.codeSyntax.WEB);
                if (v.codeSyntax && v.codeSyntax.FLUTTER) newVar.setVariableCodeSyntax("FLUTTER", v.codeSyntax.FLUTTER);
            } catch (_) {}
            if (v.description) { try { newVar.description = v.description; } catch (_) {} }

            oldIdToNew.set(v.id, newVar);
            moved++;
        }
    }

    // Re-alias: any variable in any collection that aliases a source var
    // should now alias the corresponding M3 Kit var
    invalidateVarCache();
    const allVars2 = figma.variables.getLocalVariables();
    let realiased = 0;
    for (const v of allVars2) {
        if (sourceColIds.has(v.variableCollectionId)) continue; // skip source vars themselves
        for (const modeId of Object.keys(v.valuesByMode)) {
            const val = v.valuesByMode[modeId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") continue;
            const newTarget = oldIdToNew.get(val.id);
            if (!newTarget) continue;
            try { v.setValueForMode(modeId, aliasOf(newTarget)); realiased++; } catch (_) {}
        }
    }

    // Delete source collections
    const deleted = [];
    for (const col of sourceCols) {
        try {
            const colVars2 = figma.variables.getLocalVariables()
                .filter(v => v.variableCollectionId === col.id);
            for (const v of colVars2) { try { v.remove(); } catch (_) {} }
            const remaining = figma.variables.getLocalVariables()
                .filter(v => v.variableCollectionId === col.id);
            if (remaining.length === 0) { col.remove(); deleted.push(col.name); }
        } catch (_) {}
    }
    invalidateVarCache();
    return { moved, realiased, deleted };
}

/**
 * createSysDisabledTokens
 * -----------------------
 * Creates two FLOAT variables in M3 Kit for M3 disabled state opacities.
 * Both alias their ref/opacity/* counterpart -- fully live chain:
 *
 *   ref/opacity/38 = 0.38
 *     ↑ aliased by
 *   sys/state/disabled/content-opacity     → bound to disabled Content node.opacity
 *     (dims the entire content group: label + icon -- correct M3 behaviour)
 *
 *   ref/opacity/12 = 0.12
 *     ↑ aliased by
 *   sys/state/disabled/container-opacity   → bound to disabled container fill opacity
 *     (dims only the container fill, children unaffected)
 *
 * FLOAT→FLOAT aliasing works perfectly in Figma -- no COLOR alpha limitation.
 * Changing ref/opacity/38 propagates automatically to all disabled content nodes.
 */
function createSysDisabledTokens(kitCol, refCol) {
    const [modeId] = ensureModes(kitCol, ["Value"]);

    const tokens = [
        // [sys-name, ref-name, fallback, flutter-syntax, description]
        [
            "sys/state/disabled/content-opacity",
            "ref/opacity/38",
            0.38,
            "0.38 // disabled content opacity (M3 spec: md.sys.state.disabled.content-opacity)",
            "Disabled content opacity (38%). Bound to disabled Content node opacity -- dims label + icon together. Aliases ref/opacity/38. Flutter: widget.opacity = 0.38 or Opacity(opacity: 0.38, child: ...)"
        ],
        [
            "sys/state/disabled/container-opacity",
            "ref/opacity/12",
            0.12,
            "0.12 // disabled container opacity (M3 spec: md.sys.state.disabled.container-opacity)",
            "Disabled container fill opacity (12%). Bound to disabled container fill paint opacity -- container dims, children unaffected. Aliases ref/opacity/12. Flutter: colorScheme.onSurface.withValues(alpha: 0.12)"
        ],
    ];

    let count = 0;
    for (const [sysName, refName, fallback, flutterSyntax, description] of tokens) {
        const refVar = findVariable(refName, refCol) || findVariable(refName);
        const sysVar = getOrCreateVariable(sysName, kitCol, "FLOAT");
        if (refVar) {
            try { sysVar.setValueForMode(modeId, aliasOf(refVar)); } catch (_) {
                sysVar.setValueForMode(modeId, fallback);
            }
        } else {
            sysVar.setValueForMode(modeId, fallback);
        }
        setCodeSyntax(sysVar, sysName, sysName, flutterSyntax);
        try { sysVar.description = description; } catch (_) {}
        count++;
    }
    return count;
}

function handleGenerate(message) {
    var _a, _b;
    invalidateVarCache(); // fresh snapshot before any generation
    const categories = new Set(((_a = message.categories) !== null && _a !== void 0 ? _a : []));
    const successHex = (message.success && /^#[0-9a-f]{6}$/i.test(message.success))
        ? message.success : null;
    const warningHex = (message.warning && /^#[0-9a-f]{6}$/i.test(message.warning))
        ? message.warning : null;

    const palettes = {
        primary: generateTonalPalette(message.primary),
        secondary: generateTonalPalette(message.secondary),
        tertiary: generateTonalPalette(message.tertiary),
        neutral: generateTonalPalette(message.neutral),
        "neutral-variant": inferNeutralVariantPalette(message.neutral),
        error: generateTonalPalette("#B3261E"),
    };
    // Add semantic roles only if user hasn't removed them
    if (successHex) palettes["success"] = generateTonalPalette(successHex);
    if (warningHex) palettes["warning"] = generateTonalPalette(warningHex);
    // Positive/negative: if user provided a custom hex different from their source, generate independent palette
    const positiveHex = (message.positive && /^#[0-9a-f]{6}$/i.test(message.positive)) ? message.positive : null;
    const negativeHex = (message.negative && /^#[0-9a-f]{6}$/i.test(message.negative)) ? message.negative : null;
    if (positiveHex && positiveHex.toLowerCase() !== (successHex||"#11af4b").toLowerCase())
        palettes["positive"] = generateTonalPalette(positiveHex);
    if (negativeHex && negativeHex.toLowerCase() !== "#b3261e")
        palettes["negative"] = generateTonalPalette(negativeHex);
    for (const custom of (_b = message.customColors) !== null && _b !== void 0 ? _b : []) {
        palettes[custom.name.toLowerCase()] = generateTonalPalette(custom.hex);
    }
    let created = 0;
    if (categories.has("color")) {
        post("progress", { text: "Generating color variables…", pct: 20 });
        const refCol = getOrCreateCollection("Ref Tokens");
        const colorCol = getOrCreateCollection("M3 Color");
        const [refMode] = ensureModes(refCol, ["Value"]);
        const [lightModeId, darkModeId] = ensureModes(colorCol, ["Light", "Dark"]);
        created += createRefTokens(refCol, refMode, palettes);
        // ref/opacity/* -- FLOAT primitives alongside color palette in Ref Tokens
        created += createRefOpacityTokens(refCol, refMode);
        created += createSysColorTokens(colorCol, lightModeId, darkModeId, refCol);
        created += createStateTokens(colorCol, lightModeId, darkModeId, refCol);
    }
    if (categories.has("typography")) {
        post("progress", { text: "Generating typography tokens…", pct: 35 });
        // Step 1: createRefTypefaceTokens is a no-op (ref/typeface removed -- M3 Kit is source)
        const refColType = getOrCreateCollection("Ref Tokens");
        const [refModeType] = ensureModes(refColType, ["Value"]);
        created += createRefTypefaceTokens(refColType, refModeType);
        // Font theme vars stay as raw values -- sys/typescale/* aliases them directly.
        // Step 2: sys/typescale/* go into M3 Sys (single home for all non-color sys tokens).
        //   FLOAT props alias the kit Typescale/Static/* variables (raw source).
        //   STRING props (font/weight) alias M3 Kit (Font theme) directly.
        const sysTypescaleCol = getSysCollection();
        created += createSysTypescaleTokens(sysTypescaleCol, refColType);
    }
    if (categories.has("shape")) {
        post("progress", { text: "Generating shape tokens…", pct: 45 });
        // sys/shape/* holds raw values directly in M3 Sys.
        // M3 spec has no ref tokens for shape -- shape lives only at sys tier.
        const sysColShape = getSysCollection();
        created += createSysShapeTokens(sysColShape);
    }
    if (categories.has("spacing")) {
        post("progress", { text: "Generating spacing tokens…", pct: 55 });
        const spacingCol = getSysCollection();
        const [spacingModeId] = ensureModes(spacingCol, ["Value"]);
        const spacingTokens = [
            ["sys/spacing/1", 4,  "const EdgeInsets.all(4)",  "const SizedBox(width: 4, height: 4)"],
            ["sys/spacing/2", 8,  "const EdgeInsets.all(8)",  "const SizedBox(width: 8, height: 8)"],
            ["sys/spacing/3", 12, "const EdgeInsets.all(12)", "const SizedBox(width: 12, height: 12)"],
            ["sys/spacing/4", 16, "const EdgeInsets.all(16)", "const SizedBox(width: 16, height: 16)"],
            ["sys/spacing/5", 20, "const EdgeInsets.all(20)", "const SizedBox(width: 20, height: 20)"],
            ["sys/spacing/6", 24, "const EdgeInsets.all(24)", "const SizedBox(width: 24, height: 24)"],
        ];
        for (const [name, value, webSyntax, flutterSyntax] of spacingTokens) {
            const v = getOrCreateVariable(name, spacingCol, "FLOAT");
            v.setValueForMode(spacingModeId, value);
            setCodeSyntax(v, webSyntax, name, flutterSyntax);
            created++;
        }
    }
    if (categories.has("elevation")) {
        post("progress", { text: "Generating elevation tokens…", pct: 65 });
        const elevCol = getSysCollection();
        const [elevModeId] = ensureModes(elevCol, ["Value"]);
        const elevTokens = [
            ["sys/elevation/level0", 0,  "Material(elevation: 0)",  "Material(elevation: 0)"],
            ["sys/elevation/level1", 1,  "Material(elevation: 1)",  "Material(elevation: 1)"],
            ["sys/elevation/level2", 3,  "Material(elevation: 3)",  "Material(elevation: 3)"],
            ["sys/elevation/level3", 6,  "Material(elevation: 6)",  "Material(elevation: 6)"],
            ["sys/elevation/level4", 8,  "Material(elevation: 8)",  "Material(elevation: 8)"],
            ["sys/elevation/level5", 12, "Material(elevation: 12)", "Material(elevation: 12)"],
        ];
        for (const [name, value, webSyntax, flutterSyntax] of elevTokens) {
            const v = getOrCreateVariable(name, elevCol, "FLOAT");
            v.setValueForMode(elevModeId, value);
            setCodeSyntax(v, webSyntax, name, flutterSyntax);
            created++;
        }
    }
    if (categories.has("elevation") || categories.has("color")) {
        // sys/state/disabled/* -- always created alongside elevation or color
        // since they depend on ref/opacity/* which is created with colors.
        const disabledKitCol = getSysCollection();
        const disabledRefCol = getOrCreateCollection("Ref Tokens");
        const disabledCount  = createSysDisabledTokens(disabledKitCol, disabledRefCol);
        if (disabledCount > 0) {
            post("progress", { text: "Generated sys/state/disabled/* opacity tokens…", pct: 70 });
            created += disabledCount;
        }
    }
    if (categories.has("motion")) {
        // Motion tokens skipped -- not managed by this plugin.
        post("warn", { text: "ℹ Motion tokens skipped -- manage M3 Motion collection separately." });
    }
    if (categories.has("opacity")) {
        // ref/opacity/* are created as part of the color category (createRefOpacityTokens).
        // The legacy "M3 Opacity" collection is no longer created -- opacity primitives
        // live in Ref Tokens alongside ref/palette/* per the three-tier model.
        post("warn", { text: "ℹ Opacity ref tokens are generated with Colors -- run Generate (Colors) to create ref/opacity/*." });
    }
    // Component tokens are now generated from the Bind tab (Step 1 button).
    // The "components" category is no longer surfaced in the Generate tab UI.
    // This block is intentionally skipped.
    post("done", { count: created });
}
/**
 * handleGenerateCompTokens
 * -------------------------
 * Standalone handler for the Bind tab "Generate Component Tokens" button.
 * Creates comp/* COLOR, FLOAT and STRING variables without touching any
 * component layers. Requires M3 Color to already exist (hard requirement).
 *
 * Design: Uses ONLY the spec table (createComponentTokens) as the source of
 * truth for comp/* aliases. Discovery and auto-relinking are intentionally
 * omitted -- they produce mixed alias chains (some comp/* → sys/color/*,
 * others → Schemes/*) that break the Bind tab's sysVarIdToCompVar index.
 */
/**
 * JSON_COMP_TOKENS
 * -----------------
 * Source-of-truth mapping from export.json -- 741 comp/* tokens.
 * Each entry: [tokenName, sysRef, type, flutterSyntax]
 * sysRef: "sys/color/*" | "sys/state/*" | "sys/shape/*" | "sys/elevation/*"
 *         | "sys/typescale/*" (string)  | "#rrggbb" (raw hex, no alias)
 * Generated automatically -- do not edit by hand.
 */
const JSON_COMP_TOKENS = [
  ["comp/top-app-bar/icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/top-app-bar/container-color", "sys/color/surface-container-high", "color", "Theme.of(context).colorScheme.surfaceContainerHigh"],
  ["comp/top-app-bar/label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/badge/container-color", "sys/color/error", "color", "comp/badge/container-color"],
  ["comp/badge/label-color", "sys/color/on-error", "color", "comp/badge/label-color"],
  ["comp/badge/small-badge-color", "sys/color/error", "color", "comp/badge/small-badge-color"],
  ["comp/badge/container-shape", "sys/shape/corner/full", "float", "comp/badge/container-shape"],
  ["comp/badge/label-text-style", "sys/typescale/label-small", "string", "comp/badge/label-text-style"],
  ["comp/segmented-button/container-color", "sys/color/surface", "color", "comp/segmented-button/container-color"],
  ["comp/segmented-button/outline-color", "sys/color/outline", "color", "comp/segmented-button/outline-color"],
  ["comp/segmented-button/icon-color", "sys/color/on-surface", "color", "comp/segmented-button/icon-color"],
  ["comp/segmented-button/label-color", "sys/color/on-surface", "color", "comp/segmented-button/label-color"],
  ["comp/segmented-button/disabled-icon-color", "sys/color/on-surface", "color", "comp/segmented-button/disabled-icon-color"],
  ["comp/segmented-button/disabled-label-color", "sys/color/on-surface", "color", "comp/segmented-button/disabled-label-color"],
  ["comp/segmented-button/selected-container-color", "sys/color/secondary-container", "color", "comp/segmented-button/selected-container-color"],
  ["comp/segmented-button/selected-icon-color", "sys/color/on-secondary-container", "color", "comp/segmented-button/selected-icon-color"],
  ["comp/segmented-button/selected-label-color", "sys/color/on-secondary-container", "color", "comp/segmented-button/selected-label-color"],
  ["comp/segmented-button/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/segmented-button/disabled-container-color"],
  ["comp/segmented-button/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/segmented-button/disabled-outline-color"],
  ["comp/segmented-button/container-shape", "sys/shape/corner/full", "float", "comp/segmented-button/container-shape"],
  ["comp/segmented-button/label-text-style", "sys/typescale/label-large", "string", "comp/segmented-button/label-text-style"],
  ["comp/toggle-button/filled/selected-container-color", "sys/color/primary", "color", "comp/toggle-button/filled/selected-container-color"],
  ["comp/toggle-button/filled/selected-icon-color", "sys/color/on-primary", "color", "comp/toggle-button/filled/selected-icon-color"],
  ["comp/toggle-button/filled/selected-label-color", "sys/color/on-primary", "color", "comp/toggle-button/filled/selected-label-color"],
  ["comp/toggle-button/filled/disabled-icon-color", "sys/color/on-surface", "color", "comp/toggle-button/filled/disabled-icon-color"],
  ["comp/toggle-button/filled/disabled-label-color", "sys/color/on-surface", "color", "comp/toggle-button/filled/disabled-label-color"],
  ["comp/toggle-button/filled/container-color", "sys/color/surface-container-low", "color", "comp/toggle-button/filled/container-color"],
  ["comp/toggle-button/filled/icon-color", "sys/color/on-surface", "color", "comp/toggle-button/filled/icon-color"],
  ["comp/toggle-button/filled/label-color", "sys/color/on-surface", "color", "comp/toggle-button/filled/label-color"],
  ["comp/toggle-button/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/toggle-button/filled/disabled-container-color"],
  ["comp/toggle-button/filled/round/container-shape", "sys/shape/corner/full", "float", "comp/toggle-button/filled/round/container-shape"],
  ["comp/toggle-button/filled/square/container-shape", "sys/shape/corner/medium", "float", "comp/toggle-button/filled/square/container-shape"],
  ["comp/toggle-button/filled/label-text-style", "sys/typescale/label-large", "string", "comp/toggle-button/filled/label-text-style"],
  ["comp/toggle-button/elevated/selected-container-color", "sys/color/primary", "color", "comp/toggle-button/elevated/selected-container-color"],
  ["comp/toggle-button/elevated/selected-icon-color", "sys/color/on-primary", "color", "comp/toggle-button/elevated/selected-icon-color"],
  ["comp/toggle-button/elevated/selected-label-color", "sys/color/on-primary", "color", "comp/toggle-button/elevated/selected-label-color"],
  ["comp/toggle-button/elevated/disabled-icon-color", "sys/color/on-surface", "color", "comp/toggle-button/elevated/disabled-icon-color"],
  ["comp/toggle-button/elevated/disabled-label-color", "sys/color/on-surface", "color", "comp/toggle-button/elevated/disabled-label-color"],
  ["comp/toggle-button/elevated/container-color", "sys/color/surface-container-low", "color", "comp/toggle-button/elevated/container-color"],
  ["comp/toggle-button/elevated/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/toggle-button/elevated/disabled-container-color"],
  ["comp/toggle-button/elevated/icon-color", "sys/color/on-surface", "color", "comp/toggle-button/elevated/icon-color"],
  ["comp/toggle-button/elevated/label-color", "sys/color/on-surface", "color", "comp/toggle-button/elevated/label-color"],
  ["comp/toggle-button/elevated/round/container-shape", "sys/shape/corner/full", "float", "comp/toggle-button/elevated/round/container-shape"],
  ["comp/toggle-button/elevated/square/container-shape", "sys/shape/corner/medium", "float", "comp/toggle-button/elevated/square/container-shape"],
  ["comp/toggle-button/elevated/label-text-style", "sys/typescale/label-large", "string", "comp/toggle-button/elevated/label-text-style"],
  ["comp/toggle-button/outlined/selected-container-color", "sys/color/primary", "color", "comp/toggle-button/outlined/selected-container-color"],
  ["comp/toggle-button/outlined/selected-icon-color", "sys/color/on-primary", "color", "comp/toggle-button/outlined/selected-icon-color"],
  ["comp/toggle-button/outlined/selected-label-color", "sys/color/on-primary", "color", "comp/toggle-button/outlined/selected-label-color"],
  ["comp/toggle-button/outlined/disabled-icon-color", "sys/color/on-surface", "color", "comp/toggle-button/outlined/disabled-icon-color"],
  ["comp/toggle-button/outlined/disabled-label-color", "sys/color/on-surface", "color", "comp/toggle-button/outlined/disabled-label-color"],
  ["comp/toggle-button/outlined/outline-color", "sys/color/outline", "color", "comp/toggle-button/outlined/outline-color"],
  ["comp/toggle-button/outlined/icon-color", "sys/color/on-surface", "color", "comp/toggle-button/outlined/icon-color"],
  ["comp/toggle-button/outlined/label-color", "sys/color/on-surface", "color", "comp/toggle-button/outlined/label-color"],
  ["comp/toggle-button/outlined/container-color", "sys/color/surface", "color", "comp/toggle-button/outlined/container-color"],
  ["comp/toggle-button/outlined/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/toggle-button/outlined/disabled-outline-color"],
  ["comp/toggle-button/outlined/round/container-shape", "sys/shape/corner/full", "float", "comp/toggle-button/outlined/round/container-shape"],
  ["comp/toggle-button/outlined/square/container-shape", "sys/shape/corner/medium", "float", "comp/toggle-button/outlined/square/container-shape"],
  ["comp/toggle-button/outlined/label-text-style", "sys/typescale/label-large", "string", "comp/toggle-button/outlined/label-text-style"],
  ["comp/toggle-button/tonal/selected-container-color", "sys/color/secondary-container", "color", "comp/toggle-button/tonal/selected-container-color"],
  ["comp/toggle-button/tonal/selected-icon-color", "sys/color/on-secondary-container", "color", "comp/toggle-button/tonal/selected-icon-color"],
  ["comp/toggle-button/tonal/selected-label-color", "sys/color/on-secondary-container", "color", "comp/toggle-button/tonal/selected-label-color"],
  ["comp/toggle-button/tonal/disabled-icon-color", "sys/color/on-surface", "color", "comp/toggle-button/tonal/disabled-icon-color"],
  ["comp/toggle-button/tonal/disabled-label-color", "sys/color/on-surface", "color", "comp/toggle-button/tonal/disabled-label-color"],
  ["comp/toggle-button/tonal/container-color", "sys/color/surface-container-low", "color", "comp/toggle-button/tonal/container-color"],
  ["comp/toggle-button/tonal/icon-color", "sys/color/on-surface-variant", "color", "comp/toggle-button/tonal/icon-color"],
  ["comp/toggle-button/tonal/label-color", "sys/color/on-surface-variant", "color", "comp/toggle-button/tonal/label-color"],
  ["comp/toggle-button/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/toggle-button/tonal/disabled-container-color"],
  ["comp/toggle-button/tonal/round/container-shape", "sys/shape/corner/full", "float", "comp/toggle-button/tonal/round/container-shape"],
  ["comp/toggle-button/tonal/square/container-shape", "sys/shape/corner/medium", "float", "comp/toggle-button/tonal/square/container-shape"],
  ["comp/toggle-button/tonal/label-text-style", "sys/typescale/label-large", "string", "comp/toggle-button/tonal/label-text-style"],
  ["comp/button/filled/container-color", "sys/color/primary", "color", "comp/button/filled/container-color"],
  ["comp/button/filled/icon-color", "sys/color/on-primary", "color", "comp/button/filled/icon-color"],
  ["comp/button/filled/label-color", "sys/color/on-primary", "color", "comp/button/filled/label-color"],
  ["comp/button/filled/disabled-icon-color", "sys/color/on-surface", "color", "comp/button/filled/disabled-icon-color"],
  ["comp/button/filled/disabled-label-color", "sys/color/on-surface", "color", "comp/button/filled/disabled-label-color"],
  ["comp/button/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/button/filled/disabled-container-color"],
  ["comp/button/filled/round/container-shape", "sys/shape/corner/full", "float", "comp/button/filled/round/container-shape"],
  ["comp/button/filled/square/container-shape", "sys/shape/corner/medium", "float", "comp/button/filled/square/container-shape"],
  ["comp/button/filled/container-elevation", "sys/elevation/level0", "float", "comp/button/filled/container-elevation"],
  ["comp/button/filled/label-text-style", "sys/typescale/label-large", "string", "comp/button/filled/label-text-style"],
  ["comp/button/text/container-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/button/text/disabled-icon-color", "sys/color/on-surface", "color", "comp/button/text/disabled-icon-color"],
  ["comp/button/text/disabled-label-color", "sys/color/on-surface", "color", "comp/button/text/disabled-label-color"],
  ["comp/button/text/icon-color", "sys/color/primary", "color", "comp/button/text/icon-color"],
  ["comp/button/text/label-color", "sys/color/primary", "color", "comp/button/text/label-color"],
  ["comp/button/text/round/container-shape", "sys/shape/corner/full", "float", "comp/button/text/round/container-shape"],
  ["comp/button/text/square/container-shape", "sys/shape/corner/medium", "float", "comp/button/text/square/container-shape"],
  ["comp/button/text/container-elevation", "sys/elevation/level0", "float", "comp/button/text/container-elevation"],
  ["comp/button/text/label-text-style", "sys/typescale/label-large", "string", "comp/button/text/label-text-style"],
  ["comp/button/elevated/container-color", "sys/color/surface-container-low", "color", "comp/button/elevated/container-color"],
  ["comp/button/elevated/disabled-icon-color", "sys/color/on-surface", "color", "comp/button/elevated/disabled-icon-color"],
  ["comp/button/elevated/disabled-label-color", "sys/color/on-surface", "color", "comp/button/elevated/disabled-label-color"],
  ["comp/button/elevated/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/button/elevated/disabled-container-color"],
  ["comp/button/elevated/icon-color", "sys/color/primary", "color", "comp/button/elevated/icon-color"],
  ["comp/button/elevated/label-color", "sys/color/primary", "color", "comp/button/elevated/label-color"],
  ["comp/button/elevated/round/container-shape", "sys/shape/corner/full", "float", "comp/button/elevated/round/container-shape"],
  ["comp/button/elevated/square/container-shape", "sys/shape/corner/medium", "float", "comp/button/elevated/square/container-shape"],
  ["comp/button/elevated/container-elevation", "sys/elevation/level1", "float", "comp/button/elevated/container-elevation"],
  ["comp/button/elevated/label-text-style", "sys/typescale/label-large", "string", "comp/button/elevated/label-text-style"],
  ["comp/button/outlined/outline-color", "sys/color/outline", "color", "comp/button/outlined/outline-color"],
  ["comp/button/outlined/icon-color", "sys/color/primary", "color", "comp/button/outlined/icon-color"],
  ["comp/button/outlined/label-color", "sys/color/primary", "color", "comp/button/outlined/label-color"],
  ["comp/button/outlined/container-color", "sys/color/secondary", "color", "Theme.of(context).colorScheme.secondary"],
  ["comp/button/outlined/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/button/outlined/disabled-outline-color"],
  ["comp/button/outlined/disabled-icon-color", "sys/color/on-surface", "color", "comp/button/outlined/disabled-icon-color"],
  ["comp/button/outlined/disabled-label-color", "sys/color/on-surface", "color", "comp/button/outlined/disabled-label-color"],
  ["comp/button/outlined/round/container-shape", "sys/shape/corner/full", "float", "comp/button/outlined/round/container-shape"],
  ["comp/button/outlined/square/container-shape", "sys/shape/corner/medium", "float", "comp/button/outlined/square/container-shape"],
  ["comp/button/outlined/container-elevation", "sys/elevation/level0", "float", "comp/button/outlined/container-elevation"],
  ["comp/button/outlined/label-text-style", "sys/typescale/label-large", "string", "comp/button/outlined/label-text-style"],
  ["comp/button/tonal/container-color", "sys/color/secondary-container", "color", "comp/button/tonal/container-color"],
  ["comp/button/tonal/icon-color", "sys/color/on-secondary-container", "color", "comp/button/tonal/icon-color"],
  ["comp/button/tonal/label-color", "sys/color/on-secondary-container", "color", "comp/button/tonal/label-color"],
  ["comp/button/tonal/disabled-icon-color", "sys/color/on-surface", "color", "comp/button/tonal/disabled-icon-color"],
  ["comp/button/tonal/disabled-label-color", "sys/color/on-surface", "color", "comp/button/tonal/disabled-label-color"],
  ["comp/button/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/button/tonal/disabled-container-color"],
  ["comp/button/tonal/round/container-shape", "sys/shape/corner/full", "float", "comp/button/tonal/round/container-shape"],
  ["comp/button/tonal/square/container-shape", "sys/shape/corner/medium", "float", "comp/button/tonal/square/container-shape"],
  ["comp/button/tonal/container-elevation", "sys/elevation/level0", "float", "comp/button/tonal/container-elevation"],
  ["comp/button/tonal/label-text-style", "sys/typescale/label-large", "string", "comp/button/tonal/label-text-style"],
  ["comp/icon-button/standard/container-color", "sys/color/surface", "color", "comp/icon-button/standard/container-color"],
  ["comp/icon-button/standard/icon-color", "sys/color/on-surface-variant", "color", "comp/icon-button/standard/icon-color"],
  ["comp/icon-button/standard/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-button/standard/disabled-icon-color"],
  ["comp/icon-button/standard/selected-container-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/icon-button/standard/selected-icon-color", "sys/color/primary", "color", "comp/icon-button/standard/selected-icon-color"],
  ["comp/icon-button/outlined/outline-color", "sys/color/outline", "color", "comp/icon-button/outlined/outline-color"],
  ["comp/icon-button/outlined/icon-color", "sys/color/on-surface-variant", "color", "comp/icon-button/outlined/icon-color"],
  ["comp/icon-button/outlined/container-color", "sys/color/surface", "color", "comp/icon-button/outlined/container-color"],
  ["comp/icon-button/outlined/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/icon-button/outlined/disabled-outline-color"],
  ["comp/icon-button/outlined/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-button/outlined/disabled-icon-color"],
  ["comp/icon-button/outlined/selected-container-color", "sys/color/inverse-surface", "color", "comp/icon-button/outlined/selected-container-color"],
  ["comp/icon-button/outlined/selected-icon-color", "sys/color/inverse-on-surface", "color", "comp/icon-button/outlined/selected-icon-color"],
  ["comp/icon-button/tonal/container-color", "sys/color/secondary-container", "color", "comp/icon-button/tonal/container-color"],
  ["comp/icon-button/tonal/icon-color", "sys/color/on-secondary-container", "color", "comp/icon-button/tonal/icon-color"],
  ["comp/icon-button/tonal/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-button/tonal/disabled-icon-color"],
  ["comp/icon-button/tonal/selected-container-color", "sys/color/secondary", "color", "Theme.of(context).colorScheme.secondary"],
  ["comp/icon-button/tonal/selected-icon-color", "sys/color/on-secondary", "color", "Theme.of(context).colorScheme.onSecondary"],
  ["comp/icon-button/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/icon-button/tonal/disabled-container-color"],
  ["comp/icon-button/filled/container-color", "sys/color/primary", "color", "comp/icon-button/filled/container-color"],
  ["comp/icon-button/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/icon-button/filled/disabled-container-color"],
  ["comp/icon-button/filled/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-button/filled/disabled-icon-color"],
  ["comp/icon-button/filled/icon-color", "sys/color/on-primary", "color", "comp/icon-button/filled/icon-color"],
  ["comp/split-button/icon-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/split-button/label-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/split-button/outline-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/split-button/container-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/fab-menu/container-color", "sys/color/tertiary-container", "color", "Theme.of(context).colorScheme.tertiaryContainer"],
  ["comp/fab-menu/icon-color", "sys/color/on-tertiary-container", "color", "Theme.of(context).colorScheme.onTertiaryContainer"],
  ["comp/fab-menu/label-color", "sys/color/on-tertiary-container", "color", "Theme.of(context).colorScheme.onTertiaryContainer"],
  ["comp/fab/tertiary/container-color", "sys/color/tertiary", "color", "comp/fab/tertiary/container-color"],
  ["comp/fab/tertiary/icon-color", "sys/color/on-tertiary", "color", "comp/fab/tertiary/icon-color"],
  ["comp/fab/tertiary/label-color", "sys/color/on-tertiary", "color", "Theme.of(context).colorScheme.onTertiary"],
  ["comp/fab/tertiary/container-shape", "sys/shape/corner/large", "float", "comp/fab/tertiary/container-shape"],
  ["comp/fab/secondary/container-color", "sys/color/secondary", "color", "comp/fab/secondary/container-color"],
  ["comp/fab/secondary/icon-color", "sys/color/on-secondary", "color", "comp/fab/secondary/icon-color"],
  ["comp/fab/secondary/label-color", "sys/color/on-secondary", "color", "Theme.of(context).colorScheme.onSecondary"],
  ["comp/fab/secondary/container-shape", "sys/shape/corner/large", "float", "comp/fab/secondary/container-shape"],
  ["comp/fab/primary/container-color", "sys/color/primary", "color", "comp/fab/primary/container-color"],
  ["comp/fab/primary/icon-color", "sys/color/on-primary", "color", "comp/fab/primary/icon-color"],
  ["comp/fab/primary/label-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/fab/primary/container-shape", "sys/shape/corner/large", "float", "comp/fab/primary/container-shape"],
  ["comp/fab/tertiary-container/container-color", "sys/color/tertiary-container", "color", "comp/fab/tertiary-container/container-color"],
  ["comp/fab/tertiary-container/icon-color", "sys/color/on-tertiary-container", "color", "comp/fab/tertiary-container/icon-color"],
  ["comp/fab/tertiary-container/label-color", "sys/color/on-tertiary-container", "color", "Theme.of(context).colorScheme.onTertiaryContainer"],
  ["comp/fab/tertiary-container/container-shape", "sys/shape/corner/large", "float", "comp/fab/tertiary-container/container-shape"],
  ["comp/fab/secondary-container/container-color", "sys/color/secondary-container", "color", "comp/fab/secondary-container/container-color"],
  ["comp/fab/secondary-container/icon-color", "sys/color/on-secondary-container", "color", "comp/fab/secondary-container/icon-color"],
  ["comp/fab/secondary-container/label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/fab/secondary-container/container-shape", "sys/shape/corner/large", "float", "comp/fab/secondary-container/container-shape"],
  ["comp/fab/primary-container/container-color", "sys/color/primary-container", "color", "comp/fab/primary-container/container-color"],
  ["comp/fab/primary-container/icon-color", "sys/color/on-primary-container", "color", "comp/fab/primary-container/icon-color"],
  ["comp/fab/primary-container/label-color", "sys/color/on-primary-container", "color", "Theme.of(context).colorScheme.onPrimaryContainer"],
  ["comp/fab/primary-container/container-shape", "sys/shape/corner/large", "float", "comp/fab/primary-container/container-shape"],
  ["comp/fab/primary-container/container-elevation", "sys/elevation/level3", "float", "comp/fab/primary-container/container-elevation"],
  ["comp/fab/small/container-shape", "sys/shape/corner/medium", "float", "comp/fab/small/container-shape"],
  ["comp/fab/small/container-elevation", "sys/elevation/level3", "float", "comp/fab/small/container-elevation"],
  ["comp/fab/large/container-shape", "sys/shape/corner/extra-large", "float", "comp/fab/large/container-shape"],
  ["comp/fab/large/container-elevation", "sys/elevation/level3", "float", "comp/fab/large/container-elevation"],
  ["comp/fab/extended/container-shape", "sys/shape/corner/full", "float", "comp/fab/extended/container-shape"],
  ["comp/fab/extended/container-elevation", "sys/elevation/level3", "float", "comp/fab/extended/container-elevation"],
  ["comp/fab/extended/label-text-style", "sys/typescale/label-large", "string", "comp/fab/extended/label-text-style"],
  ["comp/card/elevated/container-color", "sys/color/surface-container-low", "color", "comp/card/elevated/container-color"],
  ["comp/card/elevated/label-color", "sys/color/on-primary-container", "color", "Theme.of(context).colorScheme.onPrimaryContainer"],
  ["comp/card/elevated/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/card/elevated/outline-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/card/elevated/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/card/elevated/disabled-container-color"],
  ["comp/card/elevated/container-shape", "sys/shape/corner/medium", "float", "comp/card/elevated/container-shape"],
  ["comp/card/elevated/container-elevation", "sys/elevation/level1", "float", "comp/card/elevated/container-elevation"],
  ["comp/card/elevated/hover-container-elevation", "sys/elevation/level2", "float", "comp/card/elevated/hover-container-elevation"],
  ["comp/card/outlined/container-color", "sys/color/surface", "color", "comp/card/outlined/container-color"],
  ["comp/card/outlined/outline-color", "sys/color/outline-variant", "color", "comp/card/outlined/outline-color"],
  ["comp/card/outlined/container-shape", "sys/shape/corner/medium", "float", "comp/card/outlined/container-shape"],
  ["comp/card/outlined/container-elevation", "sys/elevation/level0", "float", "comp/card/outlined/container-elevation"],
  ["comp/card/filled/container-color", "sys/color/surface-container-highest", "color", "comp/card/filled/container-color"],
  ["comp/card/filled/container-shape", "sys/shape/corner/medium", "float", "comp/card/filled/container-shape"],
  ["comp/card/filled/container-elevation", "sys/elevation/level0", "float", "comp/card/filled/container-elevation"],
  ["comp/carousel/container-color", "sys/color/surface-container-high", "color", "Theme.of(context).colorScheme.surfaceContainerHigh"],
  ["comp/checkbox/disabled-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/checkbox/error-container-color", "sys/color/error", "color", "comp/checkbox/error-container-color"],
  ["comp/checkbox/disabled-icon-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/checkbox/error-icon-color", "sys/color/on-error", "color", "Theme.of(context).colorScheme.onError"],
  ["comp/checkbox/disabled-container-color", "sys/color/surface", "color", "Theme.of(context).colorScheme.surface"],
  ["comp/checkbox/label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/checkbox/container-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/checkbox/icon-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/checkbox/disabled-selected-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/checkbox/disabled-selected-container-color"],
  ["comp/checkbox/disabled-unselected-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/checkbox/disabled-unselected-outline-color"],
  ["comp/checkbox/selected-container-color", "sys/color/primary", "color", "comp/checkbox/selected-container-color"],
  ["comp/checkbox/selected-icon-color", "sys/color/on-primary", "color", "comp/checkbox/selected-icon-color"],
  ["comp/checkbox/unselected-outline-color", "sys/color/on-surface-variant", "color", "comp/checkbox/unselected-outline-color"],
  ["comp/checkbox/container-shape", "sys/shape/corner/none", "float", "comp/checkbox/container-shape"],
  ["comp/chip/suggestion/disabled-icon-color", "sys/color/on-surface", "color", "comp/chip/suggestion/disabled-icon-color"],
  ["comp/chip/suggestion/disabled-label-color", "sys/color/on-surface", "color", "comp/chip/suggestion/disabled-label-color"],
  ["comp/chip/suggestion/selected-container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/chip/suggestion/selected-label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/chip/suggestion/container-color", "sys/color/surface", "color", "comp/chip/suggestion/container-color"],
  ["comp/chip/suggestion/label-color", "sys/color/on-surface-variant", "color", "comp/chip/suggestion/label-color"],
  ["comp/chip/suggestion/outline-color", "sys/color/outline", "color", "comp/chip/suggestion/outline-color"],
  ["comp/chip/suggestion/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/suggestion/disabled-container-color"],
  ["comp/chip/suggestion/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/suggestion/disabled-outline-color"],
  ["comp/chip/suggestion/icon-color", "sys/color/on-surface-variant", "color", "comp/chip/suggestion/icon-color"],
  ["comp/chip/suggestion/container-shape", "sys/shape/corner/small", "float", "comp/chip/suggestion/container-shape"],
  ["comp/chip/suggestion/label-text-style", "sys/typescale/label-small", "string", "comp/chip/suggestion/label-text-style"],
  ["comp/chip/assist/label-color", "sys/color/on-surface", "color", "comp/chip/assist/label-color"],
  ["comp/chip/assist/disabled-label-color", "sys/color/on-surface", "color", "comp/chip/assist/disabled-label-color"],
  ["comp/chip/assist/disabled-icon-color", "sys/color/on-surface", "color", "comp/chip/assist/disabled-icon-color"],
  ["comp/chip/assist/container-color", "sys/color/surface", "color", "comp/chip/assist/container-color"],
  ["comp/chip/assist/outline-color", "sys/color/outline", "color", "comp/chip/assist/outline-color"],
  ["comp/chip/assist/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/assist/disabled-container-color"],
  ["comp/chip/assist/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/assist/disabled-outline-color"],
  ["comp/chip/assist/icon-color", "sys/color/on-surface-variant", "color", "comp/chip/assist/icon-color"],
  ["comp/chip/assist/container-shape", "sys/shape/corner/small", "float", "comp/chip/assist/container-shape"],
  ["comp/chip/assist/label-text-style", "sys/typescale/label-small", "string", "comp/chip/assist/label-text-style"],
  ["comp/chip/filter/disabled-icon-color", "sys/color/on-surface", "color", "comp/chip/filter/disabled-icon-color"],
  ["comp/chip/filter/disabled-label-color", "sys/color/on-surface", "color", "comp/chip/filter/disabled-label-color"],
  ["comp/chip/filter/selected-label-color", "sys/color/on-secondary-container", "color", "comp/chip/filter/selected-label-color"],
  ["comp/chip/filter/selected-icon-color", "sys/color/on-secondary-container", "color", "comp/chip/filter/selected-icon-color"],
  ["comp/chip/filter/selected-container-color", "sys/color/secondary-container", "color", "comp/chip/filter/selected-container-color"],
  ["comp/chip/filter/container-color", "sys/color/surface", "color", "comp/chip/filter/container-color"],
  ["comp/chip/filter/label-color", "sys/color/on-surface-variant", "color", "comp/chip/filter/label-color"],
  ["comp/chip/filter/icon-color", "sys/color/on-surface-variant", "color", "comp/chip/filter/icon-color"],
  ["comp/chip/filter/outline-color", "sys/color/outline", "color", "comp/chip/filter/outline-color"],
  ["comp/chip/filter/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/filter/disabled-container-color"],
  ["comp/chip/filter/container-shape", "sys/shape/corner/small", "float", "comp/chip/filter/container-shape"],
  ["comp/chip/filter/label-text-style", "sys/typescale/label-small", "string", "comp/chip/filter/label-text-style"],
  ["comp/chip/input/selected-container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/chip/input/selected-icon-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/chip/input/selected-label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/chip/input/container-color", "sys/color/surface", "color", "comp/chip/input/container-color"],
  ["comp/chip/input/outline-color", "sys/color/outline", "color", "comp/chip/input/outline-color"],
  ["comp/chip/input/icon-color", "sys/color/on-surface-variant", "color", "comp/chip/input/icon-color"],
  ["comp/chip/input/label-color", "sys/color/on-surface-variant", "color", "comp/chip/input/label-color"],
  ["comp/chip/input/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/input/disabled-container-color"],
  ["comp/chip/input/disabled-icon-color", "sys/color/on-surface", "color", "comp/chip/input/disabled-icon-color"],
  ["comp/chip/input/disabled-label-color", "sys/color/on-surface", "color", "comp/chip/input/disabled-label-color"],
  ["comp/chip/input/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/chip/input/disabled-outline-color"],
  ["comp/chip/input/trailing-icon-color", "sys/color/on-surface-variant", "color", "comp/chip/input/trailing-icon-color"],
  ["comp/chip/input/container-shape", "sys/shape/corner/small", "float", "comp/chip/input/container-shape"],
  ["comp/chip/input/label-text-style", "sys/typescale/label-small", "string", "comp/chip/input/label-text-style"],
  ["comp/date-picker/disabled-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/date-picker/container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/date-picker/label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/date-picker/selected-container-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/date-picker/selected-label-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/date-picker/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/date-picker/disabled-icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/date-picker/outline-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/date-picker/divider-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/date-picker/period-selector-outline-color", "sys/color/surface-container-high", "color", "Theme.of(context).colorScheme.surfaceContainerHigh"],
  ["comp/dialog/container-color", "sys/color/surface-container-high", "color", "comp/dialog/container-color"],
  ["comp/dialog/label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/dialog/divider-color", "sys/color/outline-variant", "color", "comp/dialog/divider-color"],
  ["comp/dialog/icon-color", "sys/color/secondary", "color", "comp/dialog/icon-color"],
  ["comp/dialog/headline-color", "sys/color/on-surface", "color", "comp/dialog/headline-color"],
  ["comp/dialog/scrim-color", "sys/color/scrim", "color", "comp/dialog/scrim-color"],
  ["comp/dialog/supporting-text-color", "sys/color/on-surface-variant", "color", "comp/dialog/supporting-text-color"],
  ["comp/dialog/container-shape", "sys/shape/corner/extra-large", "float", "comp/dialog/container-shape"],
  ["comp/dialog/container-elevation", "sys/elevation/level3", "float", "comp/dialog/container-elevation"],
  ["comp/dialog/headline-text-style", "sys/typescale/headline-small", "string", "comp/dialog/headline-text-style"],
  ["comp/dialog/supporting-text-style", "sys/typescale/body-medium", "string", "comp/dialog/supporting-text-style"],
  ["comp/divider/divider-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/divider/label-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/list/item/supporting-text-color", "sys/color/surface", "color", "Theme.of(context).colorScheme.surface"],
  ["comp/list/item/container-color", "sys/color/surface-container-highest", "color", "Theme.of(context).colorScheme.surfaceContainerHighest"],
  ["comp/list/item/outline-color", "sys/color/outline", "color", "Theme.of(context).colorScheme.outline"],
  ["comp/list/item/label-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/list/item/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/list/item/divider-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/list/item/disabled-container-color", "sys/color/surface", "color", "Theme.of(context).colorScheme.surface"],
  ["comp/list/item/disabled-icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/list/item/disabled-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/list/item/selected-container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/list/item/selected-icon-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/list/item/selected-label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/progress-indicator/linear/container-color", "sys/color/surface-container-highest", "color", "comp/progress-indicator/linear/container-color"],
  ["comp/progress-indicator/linear/unselected-track-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/progress-indicator/linear/icon-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/progress-indicator/linear/active-indicator-color", "sys/color/primary", "color", "comp/progress-indicator/linear/active-indicator-color"],
  ["comp/progress-indicator/linear/stop-indicator-color", "sys/color/primary", "color", "comp/progress-indicator/linear/stop-indicator-color"],
  ["comp/progress-indicator/circular/active-indicator-color", "sys/color/primary", "color", "comp/progress-indicator/circular/active-indicator-color"],
  ["comp/progress-indicator/circular/track-color", "sys/color/surface-container-highest", "color", "comp/progress-indicator/circular/track-color"],
  ["comp/progress-indicator/circular/indicator-shape", "sys/shape/corner/full", "float", "comp/progress-indicator/circular/indicator-shape"],
  ["comp/menu/disabled-icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/menu/disabled-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/menu/disabled-outline-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/menu/selected-container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/menu/selected-icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/menu/selected-label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/menu/label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/menu/divider-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/menu/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/menu/container-color", "sys/color/secondary", "color", "Theme.of(context).colorScheme.secondary"],
  ["comp/menu/outline-color", "sys/color/outline", "color", "Theme.of(context).colorScheme.outline"],
  ["comp/menu/disabled-container-color", "sys/color/surface-container-low", "color", "Theme.of(context).colorScheme.surfaceContainerLow"],
  ["comp/navigation-bar/label-color", "sys/color/on-surface-variant", "color", "comp/navigation-bar/label-color"],
  ["comp/navigation-bar/icon-color", "sys/color/on-surface-variant", "color", "comp/navigation-bar/icon-color"],
  ["comp/navigation-bar/selected-container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/navigation-bar/selected-icon-color", "sys/color/on-secondary-container", "color", "comp/navigation-bar/selected-icon-color"],
  ["comp/navigation-bar/selected-label-color", "sys/color/on-surface", "color", "comp/navigation-bar/selected-label-color"],
  ["comp/navigation-bar/container-color", "sys/color/surface-container", "color", "comp/navigation-bar/container-color"],
  ["comp/navigation-bar/divider-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/navigation-bar/active-indicator-color", "sys/color/secondary-container", "color", "comp/navigation-bar/active-indicator-color"],
  ["comp/navigation-bar/indicator-icon-color", "sys/color/on-secondary-container", "color", "comp/navigation-bar/indicator-icon-color"],
  ["comp/navigation-bar/container-shape", "sys/shape/corner/none", "float", "comp/navigation-bar/container-shape"],
  ["comp/navigation-bar/indicator-shape", "sys/shape/corner/full", "float", "comp/navigation-bar/indicator-shape"],
  ["comp/navigation-bar/label-text-style", "sys/typescale/label-medium", "string", "comp/navigation-bar/label-text-style"],
  ["comp/radio-button/disabled-icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/radio-button/icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/radio-button/container-color", "sys/color/secondary", "color", "Theme.of(context).colorScheme.secondary"],
  ["comp/radio-button/selected-container-color", "sys/color/primary", "color", "comp/radio-button/selected-container-color"],
  ["comp/radio-button/disabled-selected-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/radio-button/disabled-selected-container-color"],
  ["comp/radio-button/disabled-unselected-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/radio-button/disabled-unselected-outline-color"],
  ["comp/radio-button/unselected-outline-color", "sys/color/on-surface-variant", "color", "comp/radio-button/unselected-outline-color"],
  ["comp/search/container-color", "sys/color/surface-container-high", "color", "comp/search/container-color"],
  ["comp/search/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/search/label-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/search/divider-color", "sys/color/outline-variant", "color", "comp/search/divider-color"],
  ["comp/search/supporting-text-color", "sys/color/surface-container-high", "color", "Theme.of(context).colorScheme.surfaceContainerHigh"],
  ["comp/search/input-color", "sys/color/on-surface", "color", "comp/search/input-color"],
  ["comp/search/leading-icon-color", "sys/color/on-surface", "color", "comp/search/leading-icon-color"],
  ["comp/search/placeholder-color", "sys/color/on-surface-variant", "color", "comp/search/placeholder-color"],
  ["comp/search/trailing-icon-color", "sys/color/on-surface-variant", "color", "comp/search/trailing-icon-color"],
  ["comp/search/view/container-color", "sys/color/surface-container-high", "color", "comp/search/view/container-color"],
  ["comp/search/view/divider-color", "sys/color/outline-variant", "color", "comp/search/view/divider-color"],
  ["comp/search/view/header-container-color", "sys/color/surface-container-high", "color", "comp/search/view/header-container-color"],
  ["comp/search/view/input-color", "sys/color/on-surface", "color", "comp/search/view/input-color"],
  ["comp/search/view/leading-icon-color", "sys/color/on-surface", "color", "comp/search/view/leading-icon-color"],
  ["comp/search/view/scrim-color", "sys/color/scrim", "color", "comp/search/view/scrim-color"],
  ["comp/search/view/trailing-icon-color", "sys/color/on-surface-variant", "color", "comp/search/view/trailing-icon-color"],
  ["comp/search/view/container-shape", "sys/shape/corner/extra-large", "float", "comp/search/view/container-shape"],
  ["comp/search/container-shape", "sys/shape/corner/full", "float", "comp/search/container-shape"],
  ["comp/search/view-shape", "sys/shape/corner/extra-large", "float", "comp/search/view-shape"],
  ["comp/search/input-text-style", "sys/typescale/body-large", "string", "comp/search/input-text-style"],
  ["comp/bottom-sheet/container-color", "sys/color/surface-container-low", "color", "Theme.of(context).colorScheme.surfaceContainerLow"],
  ["comp/bottom-sheet/label-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/bottom-sheet/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/bottom-sheet/divider-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/bottom-sheet/outline-color", "sys/color/outline-variant", "color", "Theme.of(context).colorScheme.outlineVariant"],
  ["comp/bottom-sheet/drag-handle-color", "sys/color/outline", "color", "Theme.of(context).colorScheme.outline"],
  ["comp/slider/unselected-track-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/slider/handle-color", "sys/color/primary", "color", "comp/slider/handle-color"],
  ["comp/slider/label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/slider/container-color", "sys/color/inverse-surface", "color", "Theme.of(context).colorScheme.inverseSurface"],
  ["comp/slider/disabled-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/slider/icon-color", "sys/color/on-primary", "color", "Theme.of(context).colorScheme.onPrimary"],
  ["comp/slider/disabled-icon-color", "sys/color/inverse-on-surface", "color", "Theme.of(context).colorScheme.inverseOnSurface"],
  ["comp/slider/active-track-color", "sys/color/primary", "color", "comp/slider/active-track-color"],
  ["comp/slider/disabled-active-track-color", "sys/state/On-Surface/Opacity-10", "color", "comp/slider/disabled-active-track-color"],
  ["comp/slider/disabled-handle-color", "sys/state/On-Surface/Opacity-10", "color", "comp/slider/disabled-handle-color"],
  ["comp/slider/disabled-inactive-track-color", "sys/state/On-Surface/Opacity-10", "color", "comp/slider/disabled-inactive-track-color"],
  ["comp/slider/inactive-track-color", "sys/color/surface-container-highest", "color", "comp/slider/inactive-track-color"],
  ["comp/slider/label-container-color", "sys/color/primary", "color", "comp/slider/label-container-color"],
  ["comp/slider/label-label-color", "sys/color/on-primary", "color", "comp/slider/label-label-color"],
  ["comp/slider/handle-shape", "sys/shape/corner/full", "float", "comp/slider/handle-shape"],
  ["comp/slider/label-text-style", "sys/typescale/label-medium", "string", "comp/slider/label-text-style"],
  ["comp/snackbar/label-color", "sys/color/inverse-on-surface", "color", "comp/snackbar/label-color"],
  ["comp/snackbar/container-color", "sys/color/inverse-surface", "color", "comp/snackbar/container-color"],
  ["comp/snackbar/icon-color", "sys/color/inverse-on-surface", "color", "comp/snackbar/icon-color"],
  ["comp/snackbar/action-label-color", "sys/color/inverse-primary", "color", "comp/snackbar/action-label-color"],
  ["comp/snackbar/close-icon-color", "sys/color/inverse-on-surface", "color", "comp/snackbar/close-icon-color"],
  ["comp/snackbar/container-shape", "sys/shape/corner/extra-small", "float", "comp/snackbar/container-shape"],
  ["comp/snackbar/supporting-text-style", "sys/typescale/body-medium", "string", "comp/snackbar/supporting-text-style"],
  ["comp/switch/selected-container-color", "sys/color/primary", "color", "Theme.of(context).colorScheme.primary"],
  ["comp/switch/selected-icon-color", "sys/color/on-primary-container", "color", "comp/switch/selected-icon-color"],
  ["comp/switch/disabled-icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/switch/container-color", "sys/color/surface-container-highest", "color", "Theme.of(context).colorScheme.surfaceContainerHighest"],
  ["comp/switch/outline-color", "sys/color/outline", "color", "Theme.of(context).colorScheme.outline"],
  ["comp/switch/disabled-container-color", "sys/color/surface-container-highest", "color", "Theme.of(context).colorScheme.surfaceContainerHighest"],
  ["comp/switch/disabled-selected-handle-color", "sys/color/surface", "color", "comp/switch/disabled-selected-handle-color"],
  ["comp/switch/disabled-selected-track-color", "sys/state/On-Surface/Opacity-10", "color", "comp/switch/disabled-selected-track-color"],
  ["comp/switch/disabled-track-color", "sys/color/surface-container-highest", "color", "comp/switch/disabled-track-color"],
  ["comp/switch/disabled-unselected-handle-color", "sys/state/On-Surface/Opacity-10", "color", "comp/switch/disabled-unselected-handle-color"],
  ["comp/switch/selected-handle-color", "sys/color/on-primary", "color", "comp/switch/selected-handle-color"],
  ["comp/switch/selected-track-color", "sys/color/primary", "color", "comp/switch/selected-track-color"],
  ["comp/switch/unselected-handle-color", "sys/color/outline", "color", "comp/switch/unselected-handle-color"],
  ["comp/switch/unselected-icon-color", "sys/color/surface-container-highest", "color", "comp/switch/unselected-icon-color"],
  ["comp/switch/unselected-track-color", "sys/color/surface-container-highest", "color", "comp/switch/unselected-track-color"],
  ["comp/switch/track-shape", "sys/shape/corner/full", "float", "comp/switch/track-shape"],
  ["comp/tab/selected-container-color", "sys/color/surface", "color", "Theme.of(context).colorScheme.surface"],
  ["comp/tab/container-color", "sys/color/surface", "color", "comp/tab/container-color"],
  ["comp/tab/icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/tab/label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/tab/secondary/selected-container-color", "sys/color/surface", "color", "Theme.of(context).colorScheme.surface"],
  ["comp/tab/secondary/selected-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/tab/secondary/container-color", "sys/color/surface", "color", "comp/tab/secondary/container-color"],
  ["comp/tab/secondary/label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/tab/secondary/selected-icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/tab/secondary/icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/tab/secondary/active-icon-color", "sys/color/on-surface", "color", "comp/tab/secondary/active-icon-color"],
  ["comp/tab/secondary/active-indicator-color", "sys/color/primary", "color", "comp/tab/secondary/active-indicator-color"],
  ["comp/tab/secondary/active-label-color", "sys/color/on-surface", "color", "comp/tab/secondary/active-label-color"],
  ["comp/tab/secondary/divider-color", "sys/color/outline-variant", "color", "comp/tab/secondary/divider-color"],
  ["comp/tab/secondary/inactive-icon-color", "sys/color/on-surface-variant", "color", "comp/tab/secondary/inactive-icon-color"],
  ["comp/tab/secondary/inactive-label-color", "sys/color/on-surface-variant", "color", "comp/tab/secondary/inactive-label-color"],
  ["comp/tab/secondary/label-text-style", "sys/typescale/title-small", "string", "comp/tab/secondary/label-text-style"],
  ["comp/tab/divider-color", "sys/color/outline-variant", "color", "comp/tab/divider-color"],
  ["comp/tab/active-icon-color", "sys/color/primary", "color", "comp/tab/active-icon-color"],
  ["comp/tab/active-indicator-color", "sys/color/primary", "color", "comp/tab/active-indicator-color"],
  ["comp/tab/active-label-color", "sys/color/primary", "color", "comp/tab/active-label-color"],
  ["comp/tab/inactive-icon-color", "sys/color/on-surface-variant", "color", "comp/tab/inactive-icon-color"],
  ["comp/tab/inactive-label-color", "sys/color/on-surface-variant", "color", "comp/tab/inactive-label-color"],
  ["comp/tab/label-text-style", "sys/typescale/title-small", "string", "comp/tab/label-text-style"],
  ["comp/text-field/outlined/disabled-icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/text-field/outlined/disabled-label-color", "sys/color/on-surface", "color", "comp/text-field/outlined/disabled-label-color"],
  ["comp/text-field/outlined/disabled-container-color", "sys/color/surface", "color", "Theme.of(context).colorScheme.surface"],
  ["comp/text-field/outlined/error-container-color", "sys/color/error", "color", "Theme.of(context).colorScheme.error"],
  ["comp/text-field/outlined/error-icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/text-field/outlined/label-color", "sys/color/on-surface-variant", "color", "comp/text-field/outlined/label-color"],
  ["comp/text-field/outlined/leading-icon-color", "sys/color/on-surface-variant", "color", "comp/text-field/outlined/leading-icon-color"],
  ["comp/text-field/outlined/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/text-field/outlined/container-color", "sys/color/surface", "color", "comp/text-field/outlined/container-color"],
  ["comp/text-field/outlined/outline-color", "sys/color/outline", "color", "comp/text-field/outlined/outline-color"],
  ["comp/text-field/outlined/error-label-color", "sys/color/error", "color", "comp/text-field/outlined/error-label-color"],
  ["comp/text-field/outlined/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/text-field/outlined/disabled-outline-color"],
  ["comp/text-field/outlined/active-indicator-color", "sys/color/error", "color", "Theme.of(context).colorScheme.error"],
  ["comp/text-field/outlined/caret-color", "sys/color/primary", "color", "comp/text-field/outlined/caret-color"],
  ["comp/text-field/outlined/disabled-input-color", "#ffffff", "color", "comp/text-field/outlined/disabled-input-color"],
  ["comp/text-field/outlined/error-focus-outline-color", "sys/color/error", "color", "comp/text-field/outlined/error-focus-outline-color"],
  ["comp/text-field/outlined/error-hover-outline-color", "sys/color/on-error", "color", "comp/text-field/outlined/error-hover-outline-color"],
  ["comp/text-field/outlined/error-outline-color", "sys/color/error", "color", "comp/text-field/outlined/error-outline-color"],
  ["comp/text-field/outlined/error-supporting-text-color", "sys/color/error", "color", "comp/text-field/outlined/error-supporting-text-color"],
  ["comp/text-field/outlined/error-trailing-icon-color", "sys/color/error", "color", "comp/text-field/outlined/error-trailing-icon-color"],
  ["comp/text-field/outlined/focus-outline-color", "sys/color/primary", "color", "comp/text-field/outlined/focus-outline-color"],
  ["comp/text-field/outlined/hover-outline-color", "sys/color/on-surface", "color", "comp/text-field/outlined/hover-outline-color"],
  ["comp/text-field/outlined/input-color", "sys/color/on-surface", "color", "comp/text-field/outlined/input-color"],
  ["comp/text-field/outlined/placeholder-color", "sys/color/on-surface-variant", "color", "comp/text-field/outlined/placeholder-color"],
  ["comp/text-field/outlined/supporting-text-color", "sys/color/on-surface-variant", "color", "comp/text-field/outlined/supporting-text-color"],
  ["comp/text-field/outlined/trailing-icon-color", "sys/color/on-surface-variant", "color", "comp/text-field/outlined/trailing-icon-color"],
  ["comp/text-field/outlined/container-shape", "sys/shape/corner/extra-small", "float", "comp/text-field/outlined/container-shape"],
  ["comp/text-field/outlined/input-text-style", "sys/typescale/body-large", "string", "comp/text-field/outlined/input-text-style"],
  ["comp/text-field/outlined/label-text-style", "sys/typescale/body-small", "string", "comp/text-field/outlined/label-text-style"],
  ["comp/text-field/outlined/helper-text-style", "sys/typescale/body-small", "string", "comp/text-field/outlined/helper-text-style"],
  ["comp/text-field/filled/active-indicator-color", "sys/color/on-surface-variant", "color", "comp/text-field/filled/active-indicator-color"],
  ["comp/text-field/filled/caret-color", "sys/color/primary", "color", "comp/text-field/filled/caret-color"],
  ["comp/text-field/filled/container-color", "sys/color/surface-container-highest", "color", "comp/text-field/filled/container-color"],
  ["comp/text-field/filled/disabled-active-indicator-color", "sys/state/On-Surface/Opacity-10", "color", "comp/text-field/filled/disabled-active-indicator-color"],
  ["comp/text-field/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/text-field/filled/disabled-container-color"],
  ["comp/text-field/filled/disabled-input-color", "#ffffff", "color", "comp/text-field/filled/disabled-input-color"],
  ["comp/text-field/filled/disabled-label-color", "sys/color/on-surface", "color", "comp/text-field/filled/disabled-label-color"],
  ["comp/text-field/filled/disabled-leading-icon-color", "#ffffff", "color", "comp/text-field/filled/disabled-leading-icon-color"],
  ["comp/text-field/filled/disabled-trailing-icon-color", "#ffffff", "color", "comp/text-field/filled/disabled-trailing-icon-color"],
  ["comp/text-field/filled/error-active-indicator-color", "sys/color/error", "color", "comp/text-field/filled/error-active-indicator-color"],
  ["comp/text-field/filled/error-focus-active-indicator-color", "sys/color/error", "color", "comp/text-field/filled/error-focus-active-indicator-color"],
  ["comp/text-field/filled/error-hover-active-indicator-color", "sys/color/on-error", "color", "comp/text-field/filled/error-hover-active-indicator-color"],
  ["comp/text-field/filled/error-label-color", "sys/color/error", "color", "comp/text-field/filled/error-label-color"],
  ["comp/text-field/filled/error-supporting-text-color", "sys/color/error", "color", "comp/text-field/filled/error-supporting-text-color"],
  ["comp/text-field/filled/error-trailing-icon-color", "sys/color/error", "color", "comp/text-field/filled/error-trailing-icon-color"],
  ["comp/text-field/filled/focus-active-indicator-color", "sys/color/primary", "color", "comp/text-field/filled/focus-active-indicator-color"],
  ["comp/text-field/filled/focus-label-color", "sys/color/primary", "color", "comp/text-field/filled/focus-label-color"],
  ["comp/text-field/filled/hover-active-indicator-color", "sys/color/on-surface", "color", "comp/text-field/filled/hover-active-indicator-color"],
  ["comp/text-field/filled/input-color", "sys/color/on-surface", "color", "comp/text-field/filled/input-color"],
  ["comp/text-field/filled/label-color", "sys/color/on-surface-variant", "color", "comp/text-field/filled/label-color"],
  ["comp/text-field/filled/leading-icon-color", "sys/color/on-surface-variant", "color", "comp/text-field/filled/leading-icon-color"],
  ["comp/text-field/filled/placeholder-color", "sys/color/on-surface-variant", "color", "comp/text-field/filled/placeholder-color"],
  ["comp/text-field/filled/supporting-text-color", "sys/color/on-surface-variant", "color", "comp/text-field/filled/supporting-text-color"],
  ["comp/text-field/filled/trailing-icon-color", "sys/color/on-surface-variant", "color", "comp/text-field/filled/trailing-icon-color"],
  ["comp/text-field/filled/container-shape", "sys/shape/corner/extra-small", "float", "comp/text-field/filled/container-shape"],
  ["comp/text-field/filled/input-text-style", "sys/typescale/body-large", "string", "comp/text-field/filled/input-text-style"],
  ["comp/text-field/filled/label-text-style", "sys/typescale/body-small", "string", "comp/text-field/filled/label-text-style"],
  ["comp/text-field/filled/helper-text-style", "sys/typescale/body-small", "string", "comp/text-field/filled/helper-text-style"],
  ["comp/icon-toggle/standard/icon-color", "sys/color/on-surface-variant", "color", "comp/icon-toggle/standard/icon-color"],
  ["comp/icon-toggle/standard/container-color", "sys/color/surface", "color", "comp/icon-toggle/standard/container-color"],
  ["comp/icon-toggle/standard/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-toggle/standard/disabled-icon-color"],
  ["comp/icon-toggle/standard/selected-container-color", "sys/color/surface", "color", "comp/icon-toggle/standard/selected-container-color"],
  ["comp/icon-toggle/standard/selected-icon-color", "sys/color/primary", "color", "comp/icon-toggle/standard/selected-icon-color"],
  ["comp/icon-toggle/filled/container-color", "sys/color/surface-container", "color", "comp/icon-toggle/filled/container-color"],
  ["comp/icon-toggle/filled/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/icon-toggle/filled/disabled-container-color"],
  ["comp/icon-toggle/filled/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-toggle/filled/disabled-icon-color"],
  ["comp/icon-toggle/filled/icon-color", "sys/color/on-surface", "color", "comp/icon-toggle/filled/icon-color"],
  ["comp/icon-toggle/filled/selected-container-color", "sys/color/primary", "color", "comp/icon-toggle/filled/selected-container-color"],
  ["comp/icon-toggle/filled/selected-icon-color", "sys/color/on-primary", "color", "comp/icon-toggle/filled/selected-icon-color"],
  ["comp/icon-toggle/outlined/container-color", "sys/color/surface", "color", "comp/icon-toggle/outlined/container-color"],
  ["comp/icon-toggle/outlined/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-toggle/outlined/disabled-icon-color"],
  ["comp/icon-toggle/outlined/disabled-outline-color", "sys/state/On-Surface/Opacity-10", "color", "comp/icon-toggle/outlined/disabled-outline-color"],
  ["comp/icon-toggle/outlined/icon-color", "sys/color/on-surface-variant", "color", "comp/icon-toggle/outlined/icon-color"],
  ["comp/icon-toggle/outlined/outline-color", "sys/color/outline", "color", "comp/icon-toggle/outlined/outline-color"],
  ["comp/icon-toggle/outlined/selected-container-color", "sys/color/inverse-surface", "color", "comp/icon-toggle/outlined/selected-container-color"],
  ["comp/icon-toggle/outlined/selected-icon-color", "sys/color/inverse-on-surface", "color", "comp/icon-toggle/outlined/selected-icon-color"],
  ["comp/icon-toggle/tonal/container-color", "sys/color/surface-container", "color", "comp/icon-toggle/tonal/container-color"],
  ["comp/icon-toggle/tonal/disabled-container-color", "sys/state/On-Surface/Opacity-10", "color", "comp/icon-toggle/tonal/disabled-container-color"],
  ["comp/icon-toggle/tonal/disabled-icon-color", "sys/color/on-surface", "color", "comp/icon-toggle/tonal/disabled-icon-color"],
  ["comp/icon-toggle/tonal/icon-color", "sys/color/on-surface-variant", "color", "comp/icon-toggle/tonal/icon-color"],
  ["comp/icon-toggle/tonal/selected-container-color", "sys/color/secondary-container", "color", "comp/icon-toggle/tonal/selected-container-color"],
  ["comp/icon-toggle/tonal/selected-icon-color", "sys/color/on-secondary-container", "color", "comp/icon-toggle/tonal/selected-icon-color"],
  ["comp/toolbar/container-color", "sys/color/surface-container", "color", "Theme.of(context).colorScheme.surfaceContainer"],
  ["comp/toolbar/icon-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/toolbar/label-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/toolbar/disabled-icon-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/toolbar/disabled-label-color", "sys/color/on-surface", "color", "Theme.of(context).colorScheme.onSurface"],
  ["comp/toolbar/selected-container-color", "sys/color/secondary-container", "color", "Theme.of(context).colorScheme.secondaryContainer"],
  ["comp/toolbar/selected-icon-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/toolbar/selected-label-color", "sys/color/on-secondary-container", "color", "Theme.of(context).colorScheme.onSecondaryContainer"],
  ["comp/tooltip/container-color", "sys/color/inverse-surface", "color", "comp/tooltip/container-color"],
  ["comp/tooltip/label-color", "sys/color/inverse-on-surface", "color", "comp/tooltip/label-color"],
  ["comp/tooltip/rich/container-color", "sys/color/surface-container", "color", "comp/tooltip/rich/container-color"],
  ["comp/tooltip/rich/label-color", "sys/color/on-surface-variant", "color", "Theme.of(context).colorScheme.onSurfaceVariant"],
  ["comp/tooltip/rich/action-label-color", "sys/color/inverse-primary", "color", "comp/tooltip/rich/action-label-color"],
  ["comp/tooltip/rich/supporting-text-color", "sys/color/on-surface-variant", "color", "comp/tooltip/rich/supporting-text-color"],
  ["comp/tooltip/rich/title-color", "sys/color/on-surface", "color", "comp/tooltip/rich/title-color"],
  ["comp/tooltip/rich/container-shape", "sys/shape/corner/medium", "float", "comp/tooltip/rich/container-shape"],
  ["comp/tooltip/rich/title-text-style", "sys/typescale/title-small", "string", "comp/tooltip/rich/title-text-style"],
  ["comp/tooltip/rich/body-text-style", "sys/typescale/body-small", "string", "comp/tooltip/rich/body-text-style"],
  ["comp/tooltip/container-shape", "sys/shape/corner/extra-small", "float", "comp/tooltip/container-shape"],
  ["comp/tooltip/container-elevation", "sys/elevation/level2", "float", "comp/tooltip/container-elevation"],
  ["comp/tooltip/label-text-style", "sys/typescale/body-small", "string", "comp/tooltip/label-text-style"],
  ["comp/navigation-drawer/active-indicator-color", "sys/color/secondary-container", "color", "comp/navigation-drawer/active-indicator-color"],
  ["comp/navigation-drawer/container-color", "sys/color/surface-container-low", "color", "comp/navigation-drawer/container-color"],
  ["comp/navigation-drawer/divider-color", "sys/color/outline-variant", "color", "comp/navigation-drawer/divider-color"],
  ["comp/navigation-drawer/headline-color", "sys/color/on-surface-variant", "color", "comp/navigation-drawer/headline-color"],
  ["comp/navigation-drawer/icon-color", "sys/color/on-surface-variant", "color", "comp/navigation-drawer/icon-color"],
  ["comp/navigation-drawer/label-color", "sys/color/on-surface-variant", "color", "comp/navigation-drawer/label-color"],
  ["comp/navigation-drawer/scrim-color", "sys/color/scrim", "color", "comp/navigation-drawer/scrim-color"],
  ["comp/navigation-drawer/selected-icon-color", "sys/color/on-secondary-container", "color", "comp/navigation-drawer/selected-icon-color"],
  ["comp/navigation-drawer/selected-label-color", "sys/color/on-secondary-container", "color", "comp/navigation-drawer/selected-label-color"],
  ["comp/navigation-drawer/container-shape", "sys/shape/corner/large", "float", "comp/navigation-drawer/container-shape"],
  ["comp/navigation-drawer/modal-container-elevation", "sys/elevation/level1", "float", "comp/navigation-drawer/modal-container-elevation"],
  ["comp/navigation-drawer/headline-text-style", "sys/typescale/title-small", "string", "comp/navigation-drawer/headline-text-style"],
  ["comp/navigation-drawer/label-text-style", "sys/typescale/label-medium", "string", "comp/navigation-drawer/label-text-style"],
  ["comp/navigation-rail/active-indicator-color", "sys/color/secondary-container", "color", "comp/navigation-rail/active-indicator-color"],
  ["comp/navigation-rail/container-color", "sys/color/surface", "color", "comp/navigation-rail/container-color"],
  ["comp/navigation-rail/icon-color", "sys/color/on-surface-variant", "color", "comp/navigation-rail/icon-color"],
  ["comp/navigation-rail/indicator-icon-color", "sys/color/on-secondary-container", "color", "comp/navigation-rail/indicator-icon-color"],
  ["comp/navigation-rail/label-color", "sys/color/on-surface-variant", "color", "comp/navigation-rail/label-color"],
  ["comp/navigation-rail/selected-label-color", "sys/color/on-surface", "color", "comp/navigation-rail/selected-label-color"],
  ["comp/navigation-rail/container-shape", "sys/shape/corner/none", "float", "comp/navigation-rail/container-shape"],
  ["comp/navigation-rail/indicator-shape", "sys/shape/corner/full", "float", "comp/navigation-rail/indicator-shape"],
  ["comp/navigation-rail/label-text-style", "sys/typescale/label-medium", "string", "comp/navigation-rail/label-text-style"],
];

/**
 * createCompTokensFromJson
 * -------------------------
 * Creates comp/* variables from JSON_COMP_TOKENS.
 * Interaction state tokens (hover/focus/pressed/drag state layers) are excluded.
 *
 * For each [name, sysRef, type, flutter]:
 *   color/float → alias the named sys/* variable
 *   string      → store the sys/* name as a raw string value
 *   #rrggbb     → write raw hex (4 disabled text-field tokens)
 *
 * If a comp/* token already has a valid alias (set by a previous bind run),
 * it is NOT overwritten -- the kit's binding is the source of truth.
 */
function createCompTokensFromJson(componentCol) {
    const [modeId] = ensureModes(componentCol, ["Value"]);
    invalidateVarCache();

    const allVars = figma.variables.getLocalVariables();
    const varByName = new Map();
    for (const v of allVars) varByName.set(v.name, v);

    let count = 0;
    for (const [name, sysRef, type, flutter] of JSON_COMP_TOKENS) {
        const figmaType = type === "color" ? "COLOR" : type === "float" ? "FLOAT" : "STRING";
        const variable = getOrCreateVariable(name, componentCol, figmaType);

        if (flutter) {
            try { setCodeSyntax(variable, name, name, flutter); } catch (_) {}
        }

        if (type === "string") {
            variable.setValueForMode(modeId, sysRef);
            count++; continue;
        }

        if (sysRef.startsWith("#")) {
            try {
                const [r, g, b] = hexToRgb(sysRef);
                variable.setValueForMode(modeId, { r: r/255, g: g/255, b: b/255, a: 1 });
            } catch (_) {}
            count++; continue;
        }

        // Token-specific overrides -- cases where the JSON value is known to differ
        // from what the M3 kit actually uses on component nodes.
        let effectiveSysRef = sysRef;
        // Chips: kit uses sys/color/outline-variant for outlines, not sys/color/outline
        if (name.includes("/chip/") && name.endsWith("/outline-color")) {
            effectiveSysRef = "sys/color/outline-variant";
        }

        const sysVar = varByName.get(effectiveSysRef) || findVariable(effectiveSysRef);
        if (sysVar) {
            try { variable.setValueForMode(modeId, aliasOf(sysVar)); } catch (_) {}
        }
        count++;
    }
    return count;
}

/**
 * reconcileCompTokensFromKit
 * --------------------------
 * After creating comp/* tokens from JSON, scan the actual M3 kit components
 * and update any comp/* alias that disagrees with what the kit node is bound to.
 *
 * JSON may have sys/color/outline for a token the kit uses sys/color/outline-variant --
 * this step finds those mismatches and corrects them so the sys-match check in
 * bindComponentPage passes correctly.
 *
 * Only COLOR tokens are reconciled. FLOAT (shape/elevation) and STRING (typography)
 * tokens are always correct from the JSON.
 *
 * Returns count of tokens updated.
 */
function reconcileCompTokensFromKit(componentCol) {
    invalidateVarCache();
    const allVars = figma.variables.getLocalVariables();
    const allVarsById = new Map();
    for (const v of allVars) allVarsById.set(v.id, v);

    const compVarByName = new Map();
    for (const v of allVars) {
        if (v.variableCollectionId === componentCol.id) compVarByName.set(v.name, v);
    }

    // Walk alias chain → first sys/color/*, sys/state/*, or Schemes/* variable
    function resolveToSys(varId) {
        let v = allVarsById.get(varId);
        for (let d = 0; v && d < 6; d++) {
            const n = v.name;
            if (n.startsWith("sys/color/") || n.startsWith("sys/state/") || n.startsWith("Schemes/")) return v;
            const mId = Object.keys(v.valuesByMode)[0];
            if (!mId) break;
            const val = v.valuesByMode[mId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") break;
            v = allVarsById.get(val.id);
        }
        return null;
    }

    // Normalise Schemes/* to the sys/* name it wraps
    function normSysName(v) {
        if (!v) return null;
        if (v.name.startsWith("sys/")) return v.name;
        const mId = Object.keys(v.valuesByMode)[0];
        if (!mId) return v.name;
        const val = v.valuesByMode[mId];
        if (val && typeof val === "object" && val.type === "VARIABLE_ALIAS") {
            const next = allVarsById.get(val.id);
            if (next && next.name.startsWith("sys/")) return next.name;
        }
        return v.name;
    }

    const [modeId] = ensureModes(componentCol, ["Value"]);
    let updated = 0;

    const pages = figma.root.children;
    for (let pi = 0; pi < pages.length; pi++) {
        const page = pages[pi];
        const components = getComponentNodesForPage(page);
        for (let ci = 0; ci < components.length; ci++) {
            const component = components[ci];
            const prefix = inferPrefixForComponent(component);
            if (!prefix) continue;
            const variantProps = (typeof component.variantProperties === "object" &&
                component.variantProperties !== null) ? component.variantProperties : null;

            const nodes = [component, ...component.findAll(function(n) {
                return "fills" in n || "strokes" in n;
            })];

            for (let ni = 0; ni < nodes.length; ni++) {
                const node = nodes[ni];
                const nodeName = node === component ? "" : node.name;
                const nLow = nodeName.toLowerCase().trim();
                if (nLow === "state-layer" || nLow === "state layer" || nLow === "ripple" ||
                    nLow.startsWith("state-layer") || nLow.startsWith("state layer")) continue;

                for (let fi = 0; fi < 2; fi++) {
                    const isStroke = fi === 1;
                    const field = isStroke ? "strokes" : "fills";
                    const bv = node.boundVariables && node.boundVariables[field];
                    if (!bv || !bv.length) continue;

                    const kitSys = resolveToSys(bv[0].id);
                    if (!kitSys) continue;
                    const kitNorm = normSysName(kitSys);
                    if (!kitNorm || !kitNorm.startsWith("sys/")) continue;

                    // Determine suffix -- root component strokes use variantProps directly
                    // because the component name ("Label only, Enabled") contains words
                    // like "label" that would confuse inferTokenSuffix into returning
                    // "label-color" instead of the correct "unselected-outline-color".
                    let suffix;
                    if (node === component && isStroke) {
                        const sel   = (variantProps && (variantProps["Selected"] || variantProps["selected"])) || "";
                        const state = ((variantProps && (variantProps["State"] || variantProps["state"])) || "").toLowerCase();
                        if (state === "error") {
                            suffix = "error-outline-color";
                        } else if (sel === "False" || sel === "false") {
                            // Only use unselected-outline-color if this prefix has the token
                            const unselToken = prefix + "/unselected-outline-color";
                            suffix = compVarByName.has(unselToken) ? "unselected-outline-color" : "outline-color";
                        } else {
                            suffix = "outline-color";
                        }
                    } else {
                        suffix = inferTokenSuffix(nodeName, isStroke, null, component.name, prefix, variantProps, node.type);
                    }
                    if (!suffix) continue;

                    const compVar = compVarByName.get(prefix + "/" + suffix);
                    if (!compVar || compVar.resolvedType !== "COLOR") continue;

                    // Check what comp/* currently aliases
                    const compModeId = Object.keys(compVar.valuesByMode)[0];
                    const compVal = compModeId ? compVar.valuesByMode[compModeId] : null;
                    if (!compVal || compVal.type !== "VARIABLE_ALIAS") continue;

                    const compTarget = allVarsById.get(compVal.id);
                    const compNorm = normSysName(compTarget);

                    // If they differ, update comp/* to match the kit
                    if (compNorm && compNorm !== kitNorm) {
                        // Find the sys/* variable by name
                        const kitSysVar = allVars.find(function(v) { return v.name === kitNorm; }) || kitSys;
                        try {
                            for (const mId of Object.keys(compVar.valuesByMode)) {
                                compVar.setValueForMode(mId, aliasOf(kitSysVar));
                            }
                            updated++;
                        } catch (_) {}
                    }
                }
            }
        }
    }
    return updated;
}

/**
 * handleGenerateCompTokens
 * -------------------------
 * Creates all comp/* tokens from the JSON manifest and removes any stale
 * state-layer tokens left from a previous run.
 */
function handleGenerateCompTokens() {
    invalidateVarCache();
    post("compTokensProgress", { text: "Preparing component tokens…", pct: 10 });
    const componentCol = getOrCreateCollection("Component Tokens");

    // Remove stale state-layer tokens (no longer part of Component Tokens)
    const stale = figma.variables.getLocalVariables().filter(function(v) {
        return v.variableCollectionId === componentCol.id &&
               v.name.endsWith("-state-layer-color");
    });
    for (const v of stale) { try { v.remove(); } catch (_) {} }
    if (stale.length > 0) {
        invalidateVarCache();
        post("compTokensProgress", { text: "Removed " + stale.length + " stale state-layer tokens…", pct: 15 });
    }

    post("compTokensProgress", { text: "Creating component tokens from JSON…", pct: 30 });
    const created = createCompTokensFromJson(componentCol);
    invalidateVarCache();

    // Note: reconcileCompTokensFromKit was removed. It scanned ALL component variants
    // and the last variant scanned would overwrite the comp/* alias -- corrupting tokens
    // (e.g. elevated button's surface-container overwrote filled button's primary).
    // Known JSON mismatches are now handled as targeted overrides inside createCompTokensFromJson.

    post("compTokensDone", { count: created });
}

/**
 * linkAllFillsToVariables
 * ------------------------
 * Single unified pass that handles all fill types in one operation:
 *
 *   1. Node has fillStyleId   → read style name → map to sys/color/* or ref/palette/*
 *                               → detach style → bind variable → delete style
 *   2. Node has raw hex fill  → exact hex match against ref/palette/* variables
 *                               → bind variable (no style to delete)
 *   3. Node already has a variable bound → skip
 *
 * One button, one pass, no separate steps needed.
 */
async function linkAllFillsToVariables() {
    invalidateVarCache();
    const colorCol = getCollection("M3 Color");
    const refCol   = getCollection("Ref Tokens");

    if (!colorCol && !refCol) {
        return { error: "Neither M3 Color nor Ref Tokens collections found -- run Generate first." };
    }

    // Pre-load known icon fonts
    await Promise.all([
        "Noto Sans Symbols2", "Noto Sans Symbols 2",
        "Material Symbols Outlined", "Material Symbols Rounded",
        "Material Symbols Sharp", "Material Icons",
    ].map(function(family) {
        return figma.loadFontAsync({ family: family, style: "Regular" }).catch(function() {});
    }));

    // ── Build lookup maps ─────────────────────────────────────────────────────

    // 1. varByName: variable name → variable  (sys/color/* + ref/palette/* + sys/state/*)
    const allVars = getLocalVariables();
    const varByName = new Map();
    for (var vi = 0; vi < allVars.length; vi++) {
        var v = allVars[vi];
        // Index sys/color/*, ref/palette/*, AND sys/state/* (for state-layer styles)
        if ((colorCol && v.variableCollectionId === colorCol.id) ||
            (refCol  && v.variableCollectionId === refCol.id) ||
            v.name.startsWith("sys/state/")) {
            varByName.set(v.name, v);
        }
    }

    // 2. styleIdToVar: style id → variable  (via styleNameToSysVar)
    //    styleIdsMapped: ALL styles that match M3 naming pattern (delete even if no var found)
    const styleIdToVar = new Map();
    const styleIdsMapped = new Set();
    const allStyles = figma.getLocalPaintStyles();
    for (var si = 0; si < allStyles.length; si++) {
        var style = allStyles[si];
        var targetName = styleNameToSysVar(style.name);
        if (!targetName) continue;
        styleIdsMapped.add(style.id); // mark as M3 style regardless
        var targetVar = varByName.get(targetName);
        if (targetVar) styleIdToVar.set(style.id, targetVar);
    }

    // 3. hexToRefVar: hex -> ref/palette/* variable  (for raw fills)
    const hexToRefVar = new Map();
    if (refCol) {
        for (var vi2 = 0; vi2 < allVars.length; vi2++) {
            var rv = allVars[vi2];
            if (rv.variableCollectionId !== refCol.id || rv.resolvedType !== "COLOR") continue;
            var modeIds = Object.keys(rv.valuesByMode);
            if (!modeIds.length) continue;
            var colorVal = rv.valuesByMode[modeIds[0]];
            if (!colorVal || typeof colorVal !== "object" || !("r" in colorVal)) continue;
            var hex = rgbToHex(
                Math.round(colorVal.r * 255),
                Math.round(colorVal.g * 255),
                Math.round(colorVal.b * 255)
            ).replace("#", "").toLowerCase();
            if (!hexToRefVar.has(hex)) hexToRefVar.set(hex, rv);
        }
    }

    // ── Page walk ─────────────────────────────────────────────────────────────
    const SKIP = [
        /^logos?$/i, /^icons?$/i, /^stickers?$/i,
        /^cover$/i,  /^about$/i,  /^changelog$/i,
    ];
    const pagesToWalk = figma.root.children.filter(function(p) {
        return !SKIP.some(function(r) { return r.test(p.name.trim()); });
    });

    var boundStyle = 0, boundHex = 0, skipped = 0, unmatched = 0;
    var stylesToDelete = new Set();

    for (var wi = 0; wi < pagesToWalk.length; wi++) {
        var page = pagesToWalk[wi];
        var pct = 10 + Math.round((wi / pagesToWalk.length) * 75);
        post("linkProgress", {
            text: "Linking fills… page " + (wi + 1) + " of " + pagesToWalk.length + " (" + page.name + ")",
            pct: pct
        });

        var allNodes = page.findAll(function(n) { return "fills" in n || "strokes" in n; });

        for (var ni = 0; ni < allNodes.length; ni++) {
            var node = allNodes[ni];

            // ── fills ─────────────────────────────────────────────────────────
            var fills = node.fills;
            if (Array.isArray(fills) && fills.length) {
                // Skip if variable already bound to fills
                var bvFills = node.boundVariables && node.boundVariables.fills;
                var alreadyBound = bvFills && bvFills.length > 0;

                if (!alreadyBound) {
                    var styleId = node.fillStyleId;
                    if (styleId && styleId !== "") {
                        // Case 1: has a style → map style name → variable
                        var styleVar = styleIdToVar.get(styleId);
                        if (styleVar) {
                            try {
                                node.fillStyleId = "";
                                var workPaints = fills.length > 0 ? fills : [{ type: "SOLID", color: { r: 1, g: 1, b: 1 }, opacity: 1 }];
                                if (workPaints.some(function(p) { return p.type === "SOLID"; })) {
                                    node.fills = workPaints.map(function(p) {
                                        return p.type === "SOLID" ? clonePaint(p, styleVar) : p;
                                    });
                                    stylesToDelete.add(styleId);
                                    boundStyle++;
                                }
                            } catch (_) { skipped++; }
                        } else {
                            skipped++;
                        }
                    } else {
                        // Case 2: raw hex fill → exact match against ref/palette/*
                        var solid = null;
                        for (var fi = 0; fi < fills.length; fi++) {
                            if (fills[fi].type === "SOLID" && fills[fi].opacity !== 0) {
                                solid = fills[fi]; break;
                            }
                        }
                        if (solid) {
                            var hex = rgbToHex(
                                Math.round(solid.color.r * 255),
                                Math.round(solid.color.g * 255),
                                Math.round(solid.color.b * 255)
                            ).replace("#", "").toLowerCase();
                            var hexVar = hexToRefVar.get(hex);
                            if (hexVar) {
                                try {
                                    node.fills = fills.map(function(p) {
                                        return p.type === "SOLID" ? clonePaint(p, hexVar) : p;
                                    });
                                    boundHex++;
                                } catch (_) { skipped++; }
                            } else {
                                unmatched++;
                            }
                        }
                    }
                }
            }

            // ── strokes ───────────────────────────────────────────────────────
            var strokes = node.strokes;
            if (Array.isArray(strokes) && strokes.length) {
                var bvStrokes = node.boundVariables && node.boundVariables.strokes;
                if (!(bvStrokes && bvStrokes.length)) {
                    var strokeStyleId = node.strokeStyleId;
                    if (strokeStyleId && strokeStyleId !== "") {
                        var strokeVar = styleIdToVar.get(strokeStyleId);
                        if (strokeVar) {
                            try {
                                node.strokeStyleId = "";
                                if (strokes.some(function(p) { return p.type === "SOLID"; })) {
                                    node.strokes = strokes.map(function(p) {
                                        return p.type === "SOLID" ? clonePaint(p, strokeVar) : p;
                                    });
                                    stylesToDelete.add(strokeStyleId);
                                    boundStyle++;
                                }
                            } catch (_) { skipped++; }
                        }
                    }
                }
            }
        }
    }

    // ── Delete ALL matched M3 styles (replaced ones + state-layer orphans) ──────
    // styleIdsMapped contains ALL styles whose name matched an M3 pattern.
    // stylesToDelete contains only styles where a node was actually rebound.
    // We delete both sets: replaced styles AND M3 styles with no matching nodes
    // (e.g. state-layer styles where nodes were skipped via annotation-stroke check).
    post("linkProgress", { text: "Removing M3 styles…", pct: 88 });
    var stylesDeleted = 0;
    var allToDelete = new Set([...stylesToDelete, ...styleIdsMapped]);
    var currentStyles = figma.getLocalPaintStyles();
    for (var di = 0; di < currentStyles.length; di++) {
        if (allToDelete.has(currentStyles[di].id)) {
            try { currentStyles[di].remove(); stylesDeleted++; } catch (_) {}
        }
    }

    return {
        boundStyle:    boundStyle,
        boundHex:      boundHex,
        skipped:       skipped,
        unmatched:     unmatched,
        stylesDeleted: stylesDeleted,
    };
}

/**
 * migrateSchemesToSysColor
 * -------------------------
 * Migrates a file from the old Schemes/* variable collection to sys/color/*.
 * Pass 1 -- re-alias variables pointing to Schemes/* -> sys/color/*
 * Pass 2 -- rebind node fills/strokes bound to Schemes/* -> sys/color/*
 * Pass 3 -- delete old M3 Schemes collection
 */
async function migrateSchemesToSysColor() {
    invalidateVarCache();
    const colorCol = getCollection("M3 Color");
    if (!colorCol) {
        return { error: "M3 Color collection not found -- run Generate first." };
    }

    const allVars = getLocalVariables();
    const allCols = figma.variables.getLocalVariableCollections();

    const oldM3Col = allCols.find(function(c) {
        return c.name === "M3" || c.name === "Material 3" ||
            (c.name.toLowerCase().includes("m3") &&
             !c.name.includes("Color") && !c.name.includes("Shape") &&
             !c.name.includes("Spacing") && !c.name.includes("Elevation") &&
             !c.name.includes("Motion") && !c.name.includes("Opacity") &&
             !c.name.includes("Typescale") && !c.name.includes("Ref") &&
             !c.name.includes("Component"));
    });

    if (!oldM3Col) {
        return { error: "No old M3 Schemes collection found. Nothing to migrate." };
    }

    const sysVarByName = new Map();
    for (var vi = 0; vi < allVars.length; vi++) {
        if (allVars[vi].variableCollectionId === colorCol.id) {
            sysVarByName.set(allVars[vi].name, allVars[vi]);
        }
    }

    const schemesToSys = {
        "Schemes/Primary":"sys/color/primary","Schemes/On Primary":"sys/color/on-primary",
        "Schemes/Primary Container":"sys/color/primary-container","Schemes/On Primary Container":"sys/color/on-primary-container",
        "Schemes/Inverse Primary":"sys/color/inverse-primary","Schemes/Primary Fixed":"sys/color/primary-fixed",
        "Schemes/Primary Fixed Dim":"sys/color/primary-fixed-dim","Schemes/On Primary Fixed":"sys/color/on-primary-fixed",
        "Schemes/On Primary Fixed Variant":"sys/color/on-primary-fixed-variant",
        "Schemes/Secondary":"sys/color/secondary","Schemes/On Secondary":"sys/color/on-secondary",
        "Schemes/Secondary Container":"sys/color/secondary-container","Schemes/On Secondary Container":"sys/color/on-secondary-container",
        "Schemes/Secondary Fixed":"sys/color/secondary-fixed","Schemes/Secondary Fixed Dim":"sys/color/secondary-fixed-dim",
        "Schemes/On Secondary Fixed":"sys/color/on-secondary-fixed","Schemes/On Secondary Fixed Variant":"sys/color/on-secondary-fixed-variant",
        "Schemes/Tertiary":"sys/color/tertiary","Schemes/On Tertiary":"sys/color/on-tertiary",
        "Schemes/Tertiary Container":"sys/color/tertiary-container","Schemes/On Tertiary Container":"sys/color/on-tertiary-container",
        "Schemes/Tertiary Fixed":"sys/color/tertiary-fixed","Schemes/Tertiary Fixed Dim":"sys/color/tertiary-fixed-dim",
        "Schemes/On Tertiary Fixed":"sys/color/on-tertiary-fixed","Schemes/On Tertiary Fixed Variant":"sys/color/on-tertiary-fixed-variant",
        "Schemes/Error":"sys/color/error","Schemes/On Error":"sys/color/on-error",
        "Schemes/Error Container":"sys/color/error-container","Schemes/On Error Container":"sys/color/on-error-container",
        "Schemes/Background":"sys/color/background","Schemes/On Background":"sys/color/on-background",
        "Schemes/Surface":"sys/color/surface","Schemes/Surface Dim":"sys/color/surface-dim",
        "Schemes/Surface Bright":"sys/color/surface-bright","Schemes/Surface Container Lowest":"sys/color/surface-container-lowest",
        "Schemes/Surface Container Low":"sys/color/surface-container-low","Schemes/Surface Container":"sys/color/surface-container",
        "Schemes/Surface Container High":"sys/color/surface-container-high","Schemes/Surface Container Highest":"sys/color/surface-container-highest",
        "Schemes/On Surface":"sys/color/on-surface","Schemes/Surface Variant":"sys/color/surface-variant",
        "Schemes/On Surface Variant":"sys/color/on-surface-variant","Schemes/Outline":"sys/color/outline",
        "Schemes/Outline Variant":"sys/color/outline-variant","Schemes/Inverse Surface":"sys/color/inverse-surface",
        "Schemes/Inverse On Surface":"sys/color/inverse-on-surface","Schemes/Shadow":"sys/color/shadow",
        "Schemes/Scrim":"sys/color/scrim","Schemes/Surface Tint":"sys/color/surface-tint",
    };
    for (var k in schemesToSys) {
        schemesToSys[k.replace("Schemes/", "")] = schemesToSys[k];
    }

    const schemesIdToSysVar = new Map();
    for (var vi2 = 0; vi2 < allVars.length; vi2++) {
        var v = allVars[vi2];
        if (v.variableCollectionId !== oldM3Col.id) continue;
        var sysName = schemesToSys[v.name];
        if (sysName) {
            var sysVar = sysVarByName.get(sysName);
            if (sysVar) schemesIdToSysVar.set(v.id, sysVar);
        }
    }

    // ── Also map State Layers/* variables to their sys/state/* variables ────────
    // State Layers variables (e.g. "State Layers/Primary/Opacity-08") live in
    // the old M3 collection and may be directly bound to node fills/strokes.
    // Map them to the correct sys/state/* variable in M3 Color (which preserves
    // the opacity), NOT to the base sys/color/* solid.
    // Name format: "State Layers/<Role Title>/<Opacity-key>"
    // sys/state key: "sys/state/<Role-Kebab>/<Opacity-key>"
    //   e.g. "State Layers/On Primary/Opacity-08" → "sys/state/On-Primary/Opacity-08"
    for (var vi4 = 0; vi4 < allVars.length; vi4++) {
        var v4 = allVars[vi4];
        if (v4.variableCollectionId !== oldM3Col.id) continue;
        if (!/^state\s*layers?\//i.test(v4.name)) continue;
        // "State Layers/On Primary/Opacity-08" → parts[1]="On Primary", parts[2]="Opacity-08"
        var slParts = v4.name.split("/");
        if (slParts.length < 3) continue;
        var slRoleTitle = slParts[1].trim();           // "On Primary"
        var slOpKey     = slParts[2].trim();           // "Opacity-08"
        var slRoleKebab = slRoleTitle.replace(/\s+/g, "-"); // "On-Primary"
        var slSysStateName = "sys/state/" + slRoleKebab + "/" + slOpKey;
        var slSysStateVar  = sysVarByName.get(slSysStateName);
        if (slSysStateVar) {
            schemesIdToSysVar.set(v4.id, slSysStateVar);
        }
    }

    post("migrateProgress", { text: "Re-aliasing variables…", pct: 20 });
    var realiased = 0;
    for (var vi3 = 0; vi3 < allVars.length; vi3++) {
        var v3 = allVars[vi3];
        if (v3.variableCollectionId === oldM3Col.id) continue;
        for (var modeId in v3.valuesByMode) {
            var val = v3.valuesByMode[modeId];
            if (!val || typeof val !== "object" || val.type !== "VARIABLE_ALIAS") continue;
            var newTarget = schemesIdToSysVar.get(val.id);
            if (!newTarget) continue;
            try { v3.setValueForMode(modeId, figma.variables.createVariableAlias(newTarget)); realiased++; } catch (_) {}
        }
    }

    post("migrateProgress", { text: "Pre-loading fonts…", pct: 35 });
    await Promise.all(["Noto Sans Symbols2","Material Symbols Outlined","Material Icons"].map(function(f) {
        return figma.loadFontAsync({ family: f, style: "Regular" }).catch(function() {});
    }));

    post("migrateProgress", { text: "Rebinding node fills…", pct: 40 });
    var rebound = 0;
    var pages = figma.root.children;
    for (var wi = 0; wi < pages.length; wi++) {
        var page = pages[wi];
        post("migrateProgress", {
            text: "Rebinding… page " + (wi+1) + " of " + pages.length + " (" + page.name + ")",
            pct: 40 + Math.round((wi / pages.length) * 45)
        });
        var nodes = page.findAll(function(n) { return "fills" in n || "strokes" in n; });
        for (var ni = 0; ni < nodes.length; ni++) {
            var node = nodes[ni];
            var bv = node.boundVariables;
            if (!bv) continue;
            for (var fi = 0; fi < 2; fi++) {
                var field = fi === 0 ? "fills" : "strokes";
                var bindings = bv[field];
                if (!Array.isArray(bindings) || !bindings.length) continue;
                var binding = bindings[0];
                if (!binding || binding.type !== "VARIABLE_ALIAS") continue;
                var newVar = schemesIdToSysVar.get(binding.id);
                if (!newVar) continue;
                try {
                    var paints = node[field];
                    if (Array.isArray(paints) && paints.some(function(p) { return p.type === "SOLID"; })) {
                        node[field] = paints.map(function(p) { return p.type === "SOLID" ? clonePaint(p, newVar) : p; });
                        rebound++;
                    }
                } catch (_) {}
            }
        }
    }

    post("migrateProgress", { text: "Removing old M3 collection…", pct: 90 });
    var deleted = false;
    try {
        var oldVars = allVars.filter(function(v) { return v.variableCollectionId === oldM3Col.id; });
        for (var di = 0; di < oldVars.length; di++) { try { oldVars[di].remove(); } catch(_) {} }
        var remaining = figma.variables.getLocalVariables().filter(function(v) { return v.variableCollectionId === oldM3Col.id; });
        if (remaining.length === 0) { oldM3Col.remove(); deleted = true; }
        invalidateVarCache();
    } catch (_) {}

    return { realiased: realiased, rebound: rebound, deleted: deleted };
}

figma.ui.onmessage = async (message) => {
    try {
        if (message.type === "generate") {
            handleGenerate(message);
            return;
        }
        if (message.type === "generateCompTokens") {
            handleGenerateCompTokens();
            return;
        }
        if (message.type === "linkRawFills") {
            // Legacy -- now unified into linkRef
            const result = await linkAllFillsToVariables();
            post("linkRefDone", result.error ? { error: result.error } : {
                rebound: (result.boundStyle || 0) + (result.boundHex || 0),
                stylesDeleted: result.stylesDeleted || 0,
                refCount: 0, linked: 0, fallbacks: [], skipped: [], notFound: [], relinked: 0, deleted: false,
            });
            return;
        }
        if (message.type === "migrateSchemes") {
            const result = await migrateSchemesToSysColor();
            if (result.error) {
                post("migrateDone", { error: result.error });
            } else {
                post("migrateDone", {
                    realiased: result.realiased,
                    rebound:   result.rebound,
                    deleted:   result.deleted,
                });
            }
            return;
        }
        if (message.type === "linkRef") {
            // Unified: styles -> sys/color/* + raw hex -> ref/palette/* in one pass
            post("linkProgress", { text: "Preparing…", pct: 5 });
            let result;
            try { result = await linkAllFillsToVariables(); }
            catch(e) { result = { error: e instanceof Error ? e.message : String(e) }; }
            post("linkProgress", { text: "Done.", pct: 100 });
            if (result.error) {
                post("linkRefDone", { error: result.error });
            } else {
                post("linkRefDone", {
                    rebound:       (result.boundStyle || 0) + (result.boundHex || 0),
                    boundStyle:    result.boundStyle    || 0,
                    boundHex:      result.boundHex      || 0,
                    stylesDeleted: result.stylesDeleted || 0,
                    unmatched:     result.unmatched     || 0,
                    refCount: 0, linked: 0, fallbacks: [], skipped: [], notFound: [], relinked: 0, deleted: false,
                });
            }
            return;
        }
        if (message.type === "scanForBind") {
            scanForBind();
            return;
        }
        if (message.type === "bindComponents") {
            // Use sequential await -- bindComponentPage is now async (batched)
            const reports = [];
            for (const pageId of message.pageIds) {
                reports.push(await bindComponentPage(pageId, message.dryRun));
            }
            const report = {
                bound: reports.flatMap((item) => item.bound),
                skipped: reports.flatMap((item) => item.skipped),
                errors: reports.flatMap((item) => item.errors),
            };
            post("bindDone", { dryRun: !!message.dryRun, report });
            return;
        }
        if (message.type === "scan") {
            scanCurrentFile();
            return;
        }
        if (message.type === "exportDart") {
            post("dartExport", {
                code: generateDartTheme({
                    primary: message.primary,
                    secondary: message.secondary,
                    tertiary: message.tertiary,
                    neutral: message.neutral,
                }),
            });
            return;
        }
        if (message.type === "executeScript" && message.scriptId === "validate") {
            validateTokens();
            return;
        }
        if (message.type === "migrateShapeKit") {
            post("migrateShapeProgress", { text: "Migrating Shape collection to M3 Kit…", pct: 10 });
            const result = await migrateShapeKitToSys();
            if (result.error) {
                post("migrateShapeDone", { error: result.error });
            } else {
                post("migrateShapeDone", {
                    realiased: result.realiased,
                    rebound:   result.rebound,
                    deleted:   result.deleted,
                });
            }
            return;
        }
        if (message.type === "consolidateKitCollections") {
            post("consolidateProgress", { text: "Consolidating Font theme + Shape + Typescale into M3 Kit…", pct: 10 });
            const result = await consolidateKitCollections();
            if (result.error) {
                post("consolidateDone", { error: result.error });
            } else {
                post("consolidateDone", {
                    moved:     result.moved,
                    realiased: result.realiased,
                    deleted:   result.deleted,
                });
            }
            return;
        }
        if (message.type === "cancelMigration") {
            post("migrationCancelled");
            return;
        }
        if (message.type === "linkCornerRadius") {
            post("cornerProgress", { text: "Finding sys/shape/corner variables...", pct: 10 });
            const result = linkCornerRadius();
            if (result.error) {
                post("cornerDone", { error: result.error });
            } else {
                post("cornerDone", result);
            }
            return;
        }
        if (message.type === "linkStateOpacity") {
            post("stateOpProgress", { text: "Finding M3 Kit state variables...", pct: 10 });
            const result = linkStateOpacity();
            if (result.error) {
                post("stateOpDone", { error: result.error });
            } else {
                post("stateOpDone", result);
            }
            return;
        }
        if (message.type === "generateNewPaletteMode") {
            const result = generateNewPaletteMode(message.palettes);
            if (result.error) {
                post("newPaletteDone", { error: result.error });
            } else {
                post("newPaletteDone", result);
            }
            return;
        }
        if (message.type === "legacySetup") {
            post("legacyProgress", { text: "Checking/creating Legacy modes...", pct: 10 });
            const result = legacySetup();
            if (result.error) {
                post("legacyDone", { error: result.error });
            } else {
                post("legacyDone", result);
            }
            return;
        }
        if (message.type === "writeFlutterSyntax") {
            const result = writeFlutterSyntaxToAllVariables();
            if (result.error) {
                post("flutterSyntaxDone", { error: result.error });
            } else {
                post("flutterSyntaxDone", {
                    updated: result.updated,
                    skipped: result.skipped,
                    total:   result.total,
                });
            }
            return;
        }
    }
    catch (error) {
        post("error", { text: error instanceof Error ? error.message : String(error) });
    }
};


// Brand hex values for Legacy-Light and Legacy-Dark modes.
// These are the specific brand colors to write into sys/color/* for each legacy mode.
var LEGACY_BRAND_LIGHT = {
        "primary": {r:0.2471,g:0.3569,b:0.8510,a:1},
        "on-primary": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "primary-container": {r:0.9098,g:0.9216,b:0.9804,a:1},
        "on-primary-container": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "secondary": {r:0.3451,g:0.1137,b:0.7451,a:1},
        "on-secondary": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "secondary-container": {r:0.9216,g:0.8941,b:0.9686,a:1},
        "on-secondary-container": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "tertiary": {r:0.1294,g:0.7804,b:0.8588,a:1},
        "on-tertiary": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "tertiary-container": {r:0.8941,g:0.9725,b:0.9843,a:1},
        "on-tertiary-container": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "error": {r:0.8392,g:0.3020,b:0.3020,a:1},
        "on-error": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "error-container": {r:0.9804,g:0.9176,b:0.9176,a:1},
        "on-error-container": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "background": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "on-background": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "surface": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "surface-dim": {r:0.9569,g:0.9647,b:0.9843,a:1},
        "on-surface": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "surface-variant": {r:0.9569,g:0.9647,b:0.9843,a:1},
        "on-surface-variant": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "outline": {r:0.9098,g:0.9216,b:0.9451,a:1},
        "inverse-surface": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "inverse-on-surface": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "success": {r:0.0000,g:0.5608,b:0.4588,a:1},
        "on-success": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "success-container": {r:0.8784,g:0.9490,b:0.9333,a:1},
        "on-success-container": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "warning": {r:0.9765,g:0.7294,b:0.3020,a:1},
        "on-warning": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "warning-container": {r:0.9961,g:0.9686,b:0.9176,a:1},
        "on-warning-container": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "positive": {r:0.0000,g:0.5608,b:0.4588,a:1},
        "on-positive": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "positive-container": {r:0.8784,g:0.9490,b:0.9333,a:1},
        "on-positive-container": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "negative": {r:0.8392,g:0.3020,b:0.3020,a:1},
        "on-negative": {r:1.0000,g:1.0000,b:1.0000,a:1},
        "negative-container": {r:0.9804,g:0.9176,b:0.9176,a:1},
        "on-negative-container": {r:0.0941,g:0.1216,b:0.1608,a:1}
};
var LEGACY_BRAND_DARK = {
        "primary": {r:0.4000,g:0.4980,b:1.0000,a:1},
        "on-primary": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "primary-container": {r:0.1922,g:0.2196,b:0.3725,a:1},
        "on-primary-container": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "secondary": {r:0.6314,g:0.4275,b:0.9922,a:1},
        "on-secondary": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "secondary-container": {r:0.2471,g:0.2039,b:0.3686,a:1},
        "on-secondary-container": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "tertiary": {r:0.3098,g:0.7882,b:0.8392,a:1},
        "on-tertiary": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "tertiary-container": {r:0.1686,g:0.2902,b:0.3333,a:1},
        "on-tertiary-container": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "error": {r:0.9804,g:0.3922,b:0.3922,a:1},
        "on-error": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "error-container": {r:0.3294,g:0.1961,b:0.2235,a:1},
        "on-error-container": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "background": {r:0.1255,g:0.1333,b:0.1725,a:1},
        "on-background": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "surface": {r:0.1255,g:0.1333,b:0.1725,a:1},
        "surface-dim": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "on-surface": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "surface-variant": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "on-surface-variant": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "outline": {r:0.1765,g:0.1882,b:0.2314,a:1},
        "inverse-surface": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "inverse-on-surface": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "success": {r:0.2471,g:0.6902,b:0.6471,a:1},
        "on-success": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "success-container": {r:0.1529,g:0.2667,b:0.2863,a:1},
        "on-success-container": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "warning": {r:1.0000,g:0.8235,b:0.4235,a:1},
        "on-warning": {r:0.0941,g:0.1216,b:0.1608,a:1},
        "warning-container": {r:0.3373,g:0.2980,b:0.2314,a:1},
        "on-warning-container": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "positive": {r:0.2471,g:0.6902,b:0.6471,a:1},
        "on-positive": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "positive-container": {r:0.1529,g:0.2667,b:0.2863,a:1},
        "on-positive-container": {r:0.9569,g:0.9569,b:0.9647,a:1},
        "negative": {r:0.9804,g:0.3922,b:0.3922,a:1},
        "on-negative": {r:0.0980,g:0.1059,b:0.1412,a:1},
        "negative-container": {r:0.3294,g:0.1961,b:0.2235,a:1},
        "on-negative-container": {r:0.9569,g:0.9569,b:0.9647,a:1}
};





// linkCornerRadius
// ----------------
// 1. Finds all comp/*shape* variables and maps their id -> the sys/shape/corner/* they alias.
// 2. Walks every master component layer across all pages:
//    a. If a corner prop is bound to a comp shape var -> rebind directly to the sys var.
//    b. If a corner prop is a raw value matching M3 -> bind to the sys var.
//    c. Already bound to sys -> skip.
// 3. Deletes all comp shape variables (FLOAT type, name contains "shape").
//
// M3 spec and Flutter both resolve shape at the sys level. No comp-level
// shape indirection is needed or used in Flutter's ThemeData/ComponentTheme system.
function linkCornerRadius() {
    invalidateVarCache();
    var allVars = figma.variables.getLocalVariables();

    var kitCol  = getCollection("M3 Kit");
    var compCol = getCollection("Component Tokens");
    if (!kitCol)  return { error: "M3 Kit collection not found." };
    if (!compCol) return { error: "Component Tokens collection not found." };

    // -- Build sys corner var map by value (works regardless of variable naming/casing)
    // Reads actual numeric values from M3 Kit FLOAT vars to find corner vars.
    // Handles: sys/shape/corner/None, Corner/None, sys/shape/corner/none etc.
    var M3_CORNER_VALUES = new Set([0, 4, 8, 12, 16, 20, 28, 32, 48, 1000]);

    var sysVarByName = new Map(); // actual var name -> var (for alias chain resolution)
    var sysVarByVal  = new Map(); // numeric value -> var (primary lookup)
    for (var vi = 0; vi < allVars.length; vi++) {
        var v = allVars[vi];
        if (v.variableCollectionId !== kitCol.id) continue;
        if (v.resolvedType !== "FLOAT") continue;
        var modeId = Object.keys(v.valuesByMode)[0];
        if (modeId === undefined) continue;
        var rawVal = v.valuesByMode[modeId];
        // Resolve one alias level in case the value is itself aliased
        if (rawVal && typeof rawVal === "object" && rawVal.type === "VARIABLE_ALIAS") {
            for (var ri = 0; ri < allVars.length; ri++) {
                if (allVars[ri].id === rawVal.id) {
                    var refModeId = Object.keys(allVars[ri].valuesByMode)[0];
                    if (refModeId !== undefined) rawVal = allVars[ri].valuesByMode[refModeId];
                    break;
                }
            }
        }
        if (typeof rawVal !== "number") continue;
        var rounded = Math.round(rawVal);
        if (!M3_CORNER_VALUES.has(rounded)) continue;
        sysVarByName.set(v.name, v);
        if (!sysVarByVal.has(rounded)) sysVarByVal.set(rounded, v);
    }

    if (sysVarByVal.size === 0) return { error: "No corner radius variables found in M3 Kit. Check the collection exists." };

    // -- Build comp shape var id -> sys/corner var mapping
    // comp shape vars alias sys/shape/corner/* or Corner/* -- follow alias to get value, then map by value
    var compShapeIdToSysVar = new Map();
    var compShapeVarsToDelete = [];
    var allVarsById2 = new Map();
    for (var bi2 = 0; bi2 < allVars.length; bi2++) allVarsById2.set(allVars[bi2].id, allVars[bi2]);

    for (var ci = 0; ci < allVars.length; ci++) {
        var cv = allVars[ci];
        if (cv.variableCollectionId !== compCol.id) continue;
        if (cv.resolvedType !== "FLOAT") continue;
        if (!cv.name.toLowerCase().includes("shape")) continue;
        compShapeVarsToDelete.push(cv);

        // Resolve the alias chain to a numeric value, then look up the kit var by value
        var modeIds = Object.keys(cv.valuesByMode);
        for (var mi = 0; mi < modeIds.length; mi++) {
            var aliasVal = cv.valuesByMode[modeIds[mi]];
            var depth = 0;
            while (aliasVal && typeof aliasVal === "object" && aliasVal.type === "VARIABLE_ALIAS" && depth < 5) {
                var aliasTarget = allVarsById2.get(aliasVal.id);
                if (!aliasTarget) break;
                // If the alias target IS the kit var we want, use it directly
                if (aliasTarget.variableCollectionId === kitCol.id && sysVarByName.has(aliasTarget.name)) {
                    compShapeIdToSysVar.set(cv.id, sysVarByName.get(aliasTarget.name));
                    break;
                }
                var tModeId = Object.keys(aliasTarget.valuesByMode)[0];
                aliasVal = tModeId !== undefined ? aliasTarget.valuesByMode[tModeId] : null;
                depth++;
            }
            if (compShapeIdToSysVar.has(cv.id)) break;
            // Fallback: if aliasVal resolved to a number, look up by value
            if (typeof aliasVal === "number") {
                var kitVar = sysVarByVal.get(Math.round(aliasVal));
                if (kitVar) { compShapeIdToSysVar.set(cv.id, kitVar); break; }
            }
        }
    }

    // -- Helper: get sys var for a raw radius value
    function getSysVarForValue(radius) {
        if (typeof radius !== "number") return null;
        var r = Math.round(radius);
        // Exact match
        if (sysVarByVal.has(r)) return sysVarByVal.get(r);
        // >= 100 -> full (pill/stadium shapes)
        if (r >= 100) return sysVarByVal.get(1000) || null;
        // Round to nearest M3 step
        var M3_STEPS = [0, 4, 8, 12, 16, 20, 28, 32, 48];
        var nearest = M3_STEPS[0], minDist = Math.abs(r - M3_STEPS[0]);
        for (var ni = 1; ni < M3_STEPS.length; ni++) {
            var dist = Math.abs(r - M3_STEPS[ni]);
            if (dist < minDist) { minDist = dist; nearest = M3_STEPS[ni]; }
        }
        return sysVarByVal.get(nearest) || null;
    }

    var CORNER_PROPS = ["cornerRadius", "topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"];
    var bound = 0, upgraded = 0, skipped = 0, unmapped = 0;

    function walkNode(node) {
        var bv = node.boundVariables || {};
        for (var pi = 0; pi < CORNER_PROPS.length; pi++) {
            var prop = CORNER_PROPS[pi];
            var existingBound = bv[prop];

            if (existingBound) {
                var boundId = existingBound.id;
                var boundTarget = allVarsById2.get(boundId);
                // Already bound to one of our kit corner vars -> keep
                if (boundTarget && sysVarByName.has(boundTarget.name)) { skipped++; continue; }
                // Bound to a comp shape var -> upgrade to kit corner var directly
                var targetSys = compShapeIdToSysVar.get(boundId);
                if (targetSys) {
                    try { node.setBoundVariable(prop, targetSys); upgraded++; }
                    catch (_) { skipped++; }
                    continue;
                }
                // Bound to something else -> skip
                skipped++;
                continue;
            }

            // No binding -- check raw value
            var rawVal = node[prop];
            if (rawVal === null || rawVal === undefined) continue;
            if (typeof rawVal !== "number") continue; // mixedNumber symbol

            var sysVar = getSysVarForValue(rawVal);
            if (sysVar) {
                try {
                    node.setBoundVariable(prop, sysVar);
                    bound++;
                } catch (_) { skipped++; }
            }
            // All values now round to nearest M3 step, so nothing is truly unmapped
        }

        if ("children" in node) {
            for (var ci2 = 0; ci2 < node.children.length; ci2++) {
                walkNode(node.children[ci2]);
            }
        }
    }

    // Walk all master components
    for (var pi2 = 0; pi2 < figma.root.children.length; pi2++) {
        var page = figma.root.children[pi2];
        var stack = [page];
        while (stack.length > 0) {
            var node = stack.pop();
            if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") {
                walkNode(node);
            } else if ("children" in node) {
                for (var ci3 = 0; ci3 < node.children.length; ci3++) {
                    stack.push(node.children[ci3]);
                }
            }
        }
    }

    // Delete all comp shape variables now that layers are rebound
    var deleted = 0;
    for (var di = 0; di < compShapeVarsToDelete.length; di++) {
        try { compShapeVarsToDelete[di].remove(); deleted++; } catch (_) {}
    }

    return {
        bound:    bound,
        upgraded: upgraded,
        deleted:  deleted,
        skipped:  skipped,
        unmapped: unmapped
    };
}

// linkStateOpacity
// ----------------
// Walks all master components across the file and binds the opacity
// property of layers to M3 Kit state variables:
//   opacity ~38% -> sys/state/disabled/content-opacity (NUMBER var in M3 Kit)
//   opacity ~12% -> sys/state/disabled/container-opacity (NUMBER var in M3 Kit)
// Skips nodes already bound to a variable.
function linkStateOpacity() {
    var allVars = figma.variables.getLocalVariables();

    // Find the M3 Kit collection
    var kitCol = getCollection("M3 Kit");
    if (!kitCol) return { error: "M3 Kit collection not found." };

    // Locate the two target NUMBER variables in M3 Kit
    var contentOpVar = null, containerOpVar = null;
    for (var vi = 0; vi < allVars.length; vi++) {
        var v = allVars[vi];
        if (v.variableCollectionId !== kitCol.id) continue;
        if (v.resolvedType !== "FLOAT") continue;
        if (v.name === "sys/state/disabled/content-opacity")   contentOpVar   = v;
        if (v.name === "sys/state/disabled/container-opacity") containerOpVar = v;
    }

    var missing = [];
    if (!contentOpVar)   missing.push("sys/state/disabled/content-opacity");
    if (!containerOpVar) missing.push("sys/state/disabled/container-opacity");
    if (missing.length > 0) return { error: "Variables not found: " + missing.join(", ") };

    // Walk all pages and find every master component node
    var bound = 0, skipped = 0;

    function walkNode(node) {
        // Check if this node has an opacity binding opportunity
        // We check: does it have a numeric opacity in the range of our targets?
        var op = node.opacity; // 0..1
        if (op === undefined || op === null) { op = 1; }

        // Check if already bound to an opacity variable
        var existingBound = node.boundVariables && node.boundVariables["opacity"];
        if (existingBound) {
            skipped++;
        } else {
            var targetVar = null;
            // 38% = 0.38 (allow +/-2% tolerance)
            if (Math.abs(op - 0.38) <= 0.02) targetVar = contentOpVar;
            // 12% = 0.12 (allow +/-2% tolerance)
            else if (Math.abs(op - 0.12) <= 0.02) targetVar = containerOpVar;

            if (targetVar) {
                try {
                    node.setBoundVariable("opacity", targetVar);
                    bound++;
                } catch (_) { skipped++; }
            } else {
                // opacity exists but doesn't match our targets -- skip
            }
        }

        // Recurse into children
        if ("children" in node) {
            for (var ci = 0; ci < node.children.length; ci++) {
                walkNode(node.children[ci]);
            }
        }
    }

    // Walk all pages
    for (var pi = 0; pi < figma.root.children.length; pi++) {
        var page = figma.root.children[pi];
        // Walk every node on the page -- find COMPONENT nodes (master components)
        var stack = [page];
        while (stack.length > 0) {
            var node = stack.pop();
            if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") {
                walkNode(node);
            } else if ("children" in node) {
                for (var ci = 0; ci < node.children.length; ci++) {
                    stack.push(node.children[ci]);
                }
            }
        }
    }

    return { bound: bound, skipped: skipped, missing: 0 };
}

// generateNewPaletteMode
// ----------------------
// Receives pre-computed tonal palettes from the UI (client-side genPalette).
// Finds or creates a "New" mode in the Ref Tokens collection and writes
// the hex values into ref/palette/<role>/<tone> variables for that mode.
//
// Strategy:
//   1. Discover every tone that already exists in the collection for each role
//      (handles non-standard tones like 5, 15, 25, 35, 87, 92, etc.)
//   2. Write New-mode values for all discovered tones using the palette
//   3. Also ensure the standard M3 tones exist for completeness
//
// palettes = { primary: { 0: "#...", 10: "#...", ... }, secondary: {...}, ... }
// The palettes object from the UI contains tones [0,10,20,30,40,50,60,70,80,90,95,99,100]
// but the UI genPalette() can compute ANY tone on demand, so we add a
// hex-for-tone computation here for tones not pre-sent from the UI.
function generateNewPaletteMode(palettes) {
    if (!palettes) return { error: "No palette data received." };
    invalidateVarCache();

    var refCol = getCollection("Ref Tokens");
    if (!refCol) return { error: "Ref Tokens collection not found. Run Generate first." };

    // Find or create "New" mode
    var newModeId = null;
    for (var mi = 0; mi < refCol.modes.length; mi++) {
        if (refCol.modes[mi].name === "New") {
            newModeId = refCol.modes[mi].modeId;
            break;
        }
    }
    if (!newModeId) {
        try { newModeId = refCol.addMode("New"); }
        catch (e) { return { error: "Could not add New mode: " + String(e) }; }
    }

    var allVars = figma.variables.getLocalVariables();
    var varByName = new Map();
    for (var vi = 0; vi < allVars.length; vi++) varByName.set(allVars[vi].name, allVars[vi]);

    // Discover all tones that already exist in ref/palette/* for any role
    // e.g. ref/palette/primary/5 -> tone 5, ref/palette/primary/87 -> tone 87
    var discoveredTones = new Set();
    for (var di = 0; di < allVars.length; di++) {
        var dv = allVars[di];
        if (!dv.name.startsWith("ref/palette/")) continue;
        if (dv.variableCollectionId !== refCol.id) continue;
        var parts = dv.name.split("/"); // ["ref","palette","primary","40"]
        if (parts.length === 4) {
            var toneVal = parseInt(parts[3], 10);
            if (!isNaN(toneVal)) discoveredTones.add(toneVal);
        }
    }

    // Merge with standard M3 tones to ensure complete coverage
    var standardTones = [0, 5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 87, 90, 92, 95, 99, 100];
    for (var si = 0; si < standardTones.length; si++) discoveredTones.add(standardTones[si]);

    var allTones = [];
    discoveredTones.forEach(function(t) { allTones.push(t); });
    allTones.sort(function(a, b) { return a - b; });

    // Helper: interpolate hex for a tone not pre-sent from the UI
    // Uses linear interpolation in the pre-computed palette map
    function hexForTone(pal, tone) {
        if (pal[tone]) return pal[tone];
        // Find neighbours in the palette
        var keys = Object.keys(pal).map(Number).sort(function(a,b){return a-b;});
        var lo = keys[0], hi = keys[keys.length - 1];
        for (var ki = 0; ki < keys.length; ki++) {
            if (keys[ki] <= tone) lo = keys[ki];
            if (keys[ki] >= tone && keys[ki - 1] !== undefined && keys[ki - 1] <= tone) { hi = keys[ki]; break; }
        }
        if (lo === hi || !pal[lo] || !pal[hi]) return pal[lo] || pal[hi];
        // Linear interpolation in sRGB (simple, sufficient for neighbouring tones)
        var t = (tone - lo) / (hi - lo);
        var lh = pal[lo].replace("#", ""), hh = pal[hi].replace("#", "");
        var lr = parseInt(lh.slice(0,2),16), lg = parseInt(lh.slice(2,4),16), lb = parseInt(lh.slice(4,6),16);
        var hr = parseInt(hh.slice(0,2),16), hg = parseInt(hh.slice(2,4),16), hb = parseInt(hh.slice(4,6),16);
        var r = Math.round(lr + (hr - lr) * t);
        var g = Math.round(lg + (hg - lg) * t);
        var b = Math.round(lb + (hb - lb) * t);
        return "#" + [r, g, b].map(function(v) { return Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"); }).join("");
    }

    // Helper: hex to Figma color
    function hexToColor(hex) {
        hex = hex.replace("#", "");
        return {
            r: parseInt(hex.slice(0, 2), 16) / 255,
            g: parseInt(hex.slice(2, 4), 16) / 255,
            b: parseInt(hex.slice(4, 6), 16) / 255,
            a: 1
        };
    }

    var written = 0;
    var roles = Object.keys(palettes);

    for (var ri = 0; ri < roles.length; ri++) {
        var role = roles[ri];
        var pal  = palettes[role];

        for (var ti = 0; ti < allTones.length; ti++) {
            var tone = allTones[ti];
            var hex  = hexForTone(pal, tone);
            if (!hex) continue;

            var color   = hexToColor(hex);
            var varName = "ref/palette/" + role + "/" + tone;
            var v = varByName.get(varName);
            if (!v) {
                try {
                    v = figma.variables.createVariable(varName, refCol.id, "COLOR");
                    varByName.set(varName, v);
                } catch (_) { continue; }
            }
            try { v.setValueForMode(newModeId, color); written++; } catch (_) {}
        }
    }

    return {
        written: written,
        roles:   roles.length,
        tones:   allTones.length
    };
}


// legacySetup
// Combined: creates Legacy-Light/Dark modes if missing, copies M3 defaults,
// then reads baked hex from sys/color/* in legacy modes and sets baked RGBA
// on all sys/state/* vars. Alias values are resolved before baking.
// M3-Light and M3-Dark are never touched.
function legacySetup() {
    invalidateVarCache();
    var allVars = figma.variables.getLocalVariables();
    var m3Col = getCollection("M3 Color");
    if (!m3Col) return { error: "M3 Color collection not found. Run Generate first." };

    var modesByName = {};
    for (var mi = 0; mi < m3Col.modes.length; mi++) {
        modesByName[m3Col.modes[mi].name] = m3Col.modes[mi].modeId;
    }
    var m3LightId  = modesByName["M3-Light"]    || modesByName["Light"] || null;
    var m3DarkId   = modesByName["M3-Dark"]     || modesByName["Dark"]  || null;
    var legLightId = modesByName["Legacy-Light"] || null;
    var legDarkId  = modesByName["Legacy-Dark"]  || null;

    var created = [];
    var copied = 0;

    if (!legLightId) {
        try { legLightId = m3Col.addMode("Legacy-Light"); created.push("Legacy-Light"); }
        catch (e) { return { error: "Could not add Legacy-Light: " + String(e) }; }
    }
    if (!legDarkId) {
        try { legDarkId = m3Col.addMode("Legacy-Dark"); created.push("Legacy-Dark"); }
        catch (e) { return { error: "Could not add Legacy-Dark: " + String(e) }; }
    }

    // Write brand hex values into Legacy sys/color/* ONLY when creating modes for
    // the first time. On re-runs the user may have manually edited legacy colors or
    // generated a new palette into them -- we must not overwrite those.
    var tempById = new Map();
    for (var ti = 0; ti < allVars.length; ti++) tempById.set(allVars[ti].id, allVars[ti]);

    function resolveBaked(val, srcModeId) {
        var depth = 0;
        while (val && typeof val === "object" && val.type === "VARIABLE_ALIAS" && depth < 10) {
            var tgt = tempById.get(val.id);
            if (!tgt) break;
            val = tgt.valuesByMode[srcModeId] || tgt.valuesByMode[Object.keys(tgt.valuesByMode)[0]];
            depth++;
        }
        return (val && typeof val === "object" && "r" in val) ? val : null;
    }

    var written = 0;
    if (created.length > 0) {
        // First-time creation: seed sys/color/* with the brand hex constants.
        // For roles not in the map, resolve M3 defaults as baked hex fallback.
        for (var wi = 0; wi < allVars.length; wi++) {
            var wv = allVars[wi];
            if (wv.variableCollectionId !== m3Col.id) continue;
            if (wv.resolvedType !== "COLOR") continue;
            if (!wv.name.startsWith("sys/color/")) continue;
            var role = wv.name.replace("sys/color/", "");

            if (created.indexOf("Legacy-Light") >= 0 && legLightId) {
                var brandL = LEGACY_BRAND_LIGHT[role];
                var targetL = brandL ? brandL : resolveBaked(wv.valuesByMode[m3LightId], m3LightId);
                if (targetL) { try { wv.setValueForMode(legLightId, targetL); written++; } catch (_) {} }
            }
            if (created.indexOf("Legacy-Dark") >= 0 && legDarkId) {
                var brandD = LEGACY_BRAND_DARK[role];
                var targetD = brandD ? brandD : resolveBaked(wv.valuesByMode[m3DarkId], m3DarkId);
                if (targetD) { try { wv.setValueForMode(legDarkId, targetD); written++; } catch (_) {} }
            }
        }
    }
    // If modes already existed, written stays 0 -- we respect whatever is currently there.
    copied = written;

    invalidateVarCache();
    allVars = figma.variables.getLocalVariables();
    var allVarsById = new Map();
    for (var ai = 0; ai < allVars.length; ai++) allVarsById.set(allVars[ai].id, allVars[ai]);

    // Resolve alias chain to actual COLOR value
    function resolveColor(val, modeId) {
        var depth = 0;
        while (val && typeof val === "object" && val.type === "VARIABLE_ALIAS" && depth < 8) {
            var target = allVarsById.get(val.id);
            if (!target) break;
            val = target.valuesByMode[modeId] || target.valuesByMode[Object.keys(target.valuesByMode)[0]];
            depth++;
        }
        return (val && typeof val === "object" && "r" in val) ? val : null;
    }

    // Build color map from sys/color/* legacy values
    var colorMap = {};
    for (var vi = 0; vi < allVars.length; vi++) {
        var v = allVars[vi];
        if (!v.name.startsWith("sys/color/")) continue;
        var role = v.name.replace("sys/color/", "");
        var lColor = legLightId ? resolveColor(v.valuesByMode[legLightId], legLightId) : null;
        var dColor = legDarkId  ? resolveColor(v.valuesByMode[legDarkId],  legDarkId)  : null;
        if (lColor || dColor) colorMap[role] = { light: lColor, dark: dColor };
    }

    // Update sys/state/* for legacy modes
    var updated = 0, skipped = 0, missing = 0;
    var m3ColId = m3Col.id;

    for (var si = 0; si < allVars.length; si++) {
        var sv = allVars[si];
        if (!sv.name.startsWith("sys/state/")) continue;
        if (sv.variableCollectionId !== m3ColId) continue;
        if (sv.resolvedType !== "COLOR") continue;

        var parts = sv.name.split("/");
        if (parts.length < 4) continue;
        var sysRole = parts[2].toLowerCase();
        var alpha   = parseFloat("0." + parts[3].replace("Opacity-", ""));
        if (isNaN(alpha)) continue;

        var ce = colorMap[sysRole];
        if (!ce) { missing++; continue; }

        if (legLightId && ce.light) {
            var lc = ce.light;
            var newL = { r: lc.r, g: lc.g, b: lc.b, a: alpha };
            var curL = sv.valuesByMode[legLightId];
            if (!curL || !("r" in curL) || Math.abs((curL.a||0)-alpha) > 0.001 || Math.abs((curL.r||0)-lc.r) > 0.004) {
                try { sv.setValueForMode(legLightId, newL); updated++; } catch (_) { skipped++; }
            } else { skipped++; }
        }
        if (legDarkId && ce.dark) {
            var dc = ce.dark;
            var newD = { r: dc.r, g: dc.g, b: dc.b, a: alpha };
            var curD = sv.valuesByMode[legDarkId];
            if (!curD || !("r" in curD) || Math.abs((curD.a||0)-alpha) > 0.001 || Math.abs((curD.r||0)-dc.r) > 0.004) {
                try { sv.setValueForMode(legDarkId, newD); updated++; } catch (_) { skipped++; }
            } else { skipped++; }
        }
    }

    var modesCreated = created.length > 0
        ? created.join(" + ") + " created with brand defaults (" + copied + " sys/color values set)"
        : "Modes exist -- reading current legacy colors to bake state layers";

    return { modesCreated: modesCreated, updated: updated, skipped: skipped, missing: missing };
}


// writeFlutterSyntaxToAllVariables
// Scans every local variable and writes a Flutter code expression
// into its WEB Code Syntax field. Covers all collections.
function writeFlutterSyntaxToAllVariables() {
    invalidateVarCache();
    var allVars = figma.variables.getLocalVariables();
    var total = allVars.length;
    var updated = 0, skipped = 0;

    // Build id map for alias resolution
    var allVarsById = new Map();
    for (var bi = 0; bi < allVars.length; bi++) allVarsById.set(allVars[bi].id, allVars[bi]);

    function toCamel(str) {
        return str.replace(/-([a-z])/g, function(_, c) { return c.toUpperCase(); });
    }

    function colorSchemeExpr(role) {
        return "Theme.of(context).colorScheme." + toCamel(role);
    }

    function typescaleExpr(scale, prop) {
        var camel = toCamel(scale);
        var propMap = {
            "size": "fontSize", "font-size": "fontSize",
            "line-height": "height", "tracking": "letterSpacing",
            "weight": "fontWeight", "weight-prominent": "fontWeight",
            "font": "fontFamily"
        };
        var fp = propMap[prop] || prop;
        return "Theme.of(context).textTheme." + camel + "?." + fp;
    }

    var SHAPE_EXPRS = {
        "none":                  "const RoundedRectangleBorder()",
        "extra-small":           "RoundedRectangleBorder(borderRadius: BorderRadius.circular(4))",
        "small":                 "RoundedRectangleBorder(borderRadius: BorderRadius.circular(8))",
        "medium":                "RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))",
        "large":                 "RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))",
        "large-increased":       "RoundedRectangleBorder(borderRadius: BorderRadius.circular(20))",
        "extra-large":           "RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))",
        "extra-large-increased": "RoundedRectangleBorder(borderRadius: BorderRadius.circular(32))",
        "extra-extra-large":     "RoundedRectangleBorder(borderRadius: BorderRadius.circular(48))",
        "full":                  "const StadiumBorder()"
    };

    var ELEV_VALUES = {
        "level0": 0, "level1": 1, "level2": 3,
        "level3": 6, "level4": 8, "level5": 12
    };

    // Given a sys/* variable name, produce its Flutter expression
    function sysToFlutter(sysName) {
        if (sysName.startsWith("sys/color/")) {
            return colorSchemeExpr(sysName.replace("sys/color/", ""));
        }
        if (sysName.startsWith("sys/shape/corner/")) {
            return SHAPE_EXPRS[sysName.replace("sys/shape/corner/", "")] || null;
        }
        if (sysName.startsWith("sys/elevation/")) {
            var ev = ELEV_VALUES[sysName.replace("sys/elevation/", "")];
            return ev !== undefined ? "Material(elevation: " + ev + ")" : null;
        }
        if (sysName.startsWith("sys/typescale/")) {
            var tsp = sysName.replace("sys/typescale/", "").split("/");
            return tsp.length >= 2 ? typescaleExpr(tsp[0], tsp[1]) : null;
        }
        if (sysName.startsWith("sys/state/")) {
            var stParts = sysName.split("/");
            if (stParts.length >= 4) {
                var stRole = toCamel(stParts[2].charAt(0).toLowerCase() + stParts[2].slice(1).replace(/-([A-Z])/g, function(_, c){ return "-" + c.toLowerCase(); }));
                var stAlpha = parseFloat("0." + stParts[3].replace("Opacity-", "")).toFixed(2);
                return "Theme.of(context).colorScheme." + stRole + ".withValues(alpha: " + stAlpha + ")";
            }
        }
        return null;
    }

    // Follow alias chain from a variable value, return the first sys/* variable found
    function resolveToSysVar(v) {
        var modeIds = Object.keys(v.valuesByMode);
        for (var mi = 0; mi < modeIds.length; mi++) {
            var val = v.valuesByMode[modeIds[mi]];
            var depth = 0;
            while (val && typeof val === "object" && val.type === "VARIABLE_ALIAS" && depth < 10) {
                var target = allVarsById.get(val.id);
                if (!target) break;
                if (target.name.startsWith("sys/")) return target.name;
                // Get value in any mode of the target
                var nextModeIds = Object.keys(target.valuesByMode);
                val = nextModeIds.length ? target.valuesByMode[nextModeIds[0]] : null;
                depth++;
            }
        }
        return null;
    }

    for (var i = 0; i < allVars.length; i++) {
        var v = allVars[i];
        var n = v.name;
        var syntax = null;

        if (n.startsWith("sys/color/")) {
            syntax = colorSchemeExpr(n.replace("sys/color/", ""));
        } else if (n.startsWith("sys/state/")) {
            var parts = n.split("/");
            if (parts.length >= 4) {
                var role = parts[2];
                var opStr = parts[3].replace("Opacity-", "");
                var alpha = parseFloat("0." + opStr).toFixed(2);
                var camelRole = toCamel(
                    role.replace(/-([A-Z])/g, function(_, c) { return "-" + c.toLowerCase(); })
                        .replace(/^([A-Z])/, function(c) { return c.toLowerCase(); })
                );
                syntax = "Theme.of(context).colorScheme." + camelRole + ".withValues(alpha: " + alpha + ")";
            }
        } else if (n.startsWith("ref/palette/")) {
            var rp = n.split("/");
            if (rp.length >= 4) {
                syntax = "// ref: " + rp[2] + "/" + rp[3];
            }
        } else if (n.startsWith("ref/opacity/")) {
            syntax = "0." + n.replace("ref/opacity/", "") + " // M3 state layer opacity";
        } else if (n.startsWith("sys/shape/corner/")) {
            var cornerName = n.replace("sys/shape/corner/", "");
            syntax = SHAPE_EXPRS[cornerName] || null;
        } else if (n.startsWith("sys/elevation/")) {
            var elevKey = n.replace("sys/elevation/", "");
            var elevVal = ELEV_VALUES[elevKey];
            if (elevVal !== undefined) {
                syntax = "Material(elevation: " + elevVal + ")";
            }
        } else if (n.startsWith("sys/typescale/")) {
            var tsParts = n.replace("sys/typescale/", "").split("/");
            if (tsParts.length >= 2) {
                syntax = typescaleExpr(tsParts[0], tsParts[1]);
            } else if (tsParts.length === 1) {
                syntax = "Theme.of(context).textTheme." + toCamel(tsParts[0]);
            }
        } else if (n.startsWith("sys/spacing/")) {
            var spModeId = Object.keys(v.valuesByMode)[0];
            var spVal = spModeId ? v.valuesByMode[spModeId] : null;
            if (typeof spVal === "number") {
                syntax = "const EdgeInsets.all(" + spVal + ")";
            }
        } else if (n.startsWith("comp/")) {
            // Follow alias chain to underlying sys/* token and derive Flutter expression.
            // This gives comp/badge/container-color -> sys/color/error ->
            //   Theme.of(context).colorScheme.error
            var sysName = resolveToSysVar(v);
            if (sysName) {
                syntax = sysToFlutter(sysName);
            }
            // If no sys/* alias found (e.g. direct value or unresolvable), skip
            if (!syntax) { skipped++; continue; }
        } else if (n.startsWith("Schemes/")) {
            var schemePart = n.replace("Schemes/", "").toLowerCase().replace(/\s+/g, "-");
            syntax = colorSchemeExpr(schemePart);
        } else {
            skipped++;
            continue;
        }

        if (!syntax) { skipped++; continue; }

        try {
            var currentSyntax = null;
            try { currentSyntax = v.codeSyntax && v.codeSyntax["WEB"]; } catch (_) {}
            if (currentSyntax === syntax) { skipped++; continue; }
            v.setVariableCodeSyntax("WEB", syntax);
            updated++;
        } catch (_) {
            skipped++;
        }
    }

    return { updated: updated, skipped: skipped, total: total };
}