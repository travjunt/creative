/* ── State ───────────────────────────────────────────────────── */
const state = {
  step: 0,
  maxStep: 0,         // highest step reached — controls pill nav
  brand: {},
  personas: [],       // full persona objects
  selected: [],       // persona ids selected for generation
  strategies: [],     // strategy per selected persona
  productFile: null,
  jobId: null,
  outputs: {},        // personaName → [{name, url}]
  activeTab: null,
};

/* ── Helpers ─────────────────────────────────────────────────── */
function $(id) { return document.getElementById(id); }

function stripMarkdown(text) {
  return (text || '').replace(/\*\*/g, '').replace(/\*/g, '').replace(/^#+\s*/gm, '').trim();
}

function showStep(n) {
  document.querySelectorAll('.step').forEach(el => el.classList.add('hidden'));
  if (n === 'brief-review') {
    $('step-brief-review')?.classList.remove('hidden');
  } else {
    $(`step-${n === 'progress' ? 'progress' : n === 'output' ? 'output' : n}`)?.classList.remove('hidden');
  }

  // Reset generate button when navigating back to step 4
  if (n === 4) {
    const gb = $('generate-assets-btn');
    if (gb) { gb.disabled = false; gb.textContent = '✦ Generate Assets'; }
  }

  // Track highest step reached
  if (typeof n === 'number') state.maxStep = Math.max(state.maxStep, n);
  if (n === 'output' || n === 'progress') state.maxStep = 99;

  // Update step nav pills
  document.querySelectorAll('.step-pill').forEach(pill => {
    const s = parseInt(pill.dataset.step);
    pill.classList.remove('active', 'done');
    if (n === 'output' || n === 'progress') {
      if (!isNaN(s)) pill.classList.add('done');
    } else if (n === 'brief-review') {
      if (s === 0) pill.classList.add('active');
    } else {
      if (s === n) pill.classList.add('active');
      else if (s < n) pill.classList.add('done');
    }
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  state.step = n;
}

// Logo → back to start
$('logo-home').addEventListener('click', () => showStep(0));

// Step pills are always clickable for any step up to maxStep
document.querySelectorAll('.step-pill').forEach(pill => {
  pill.style.cursor = 'pointer';
  pill.addEventListener('click', () => {
    const n = parseInt(pill.dataset.step);
    if (isNaN(n) || n > state.maxStep) return;
    if (n === 3 && state.personas.length) {
      const selected = state.personas.filter(p => state.selected.includes(p.id));
      renderStrategyCards(selected);
    }
    showStep(n);
  });
});

/* ── Step 0: Brief Upload ────────────────────────────────────── */
const briefFile   = $('brief-file');
const briefText   = $('brief-text');
const parseBriefBtn = $('parse-brief-btn');

function updateParseBtnState() {
  const hasFile = briefFile?.files?.length > 0;
  const hasText = briefText?.value?.trim().length > 0;
  if (parseBriefBtn) parseBriefBtn.disabled = !hasFile && !hasText;
}

briefFile?.addEventListener('change', updateParseBtnState);
briefText?.addEventListener('input', updateParseBtnState);

$('brief-upload-zone')?.addEventListener('dragover', e => { e.preventDefault(); });
$('brief-upload-zone')?.addEventListener('drop', e => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f) { briefFile.files = e.dataTransfer.files; updateParseBtnState(); }
});

$('skip-brief-btn')?.addEventListener('click', () => showStep(1));

parseBriefBtn?.addEventListener('click', async () => {
  setLoading(parseBriefBtn, true, 'Parsing…');

  try {
    const formData = new FormData();
    if (briefFile?.files?.length) {
      formData.append('file', briefFile.files[0]);
    } else {
      formData.append('text', briefText.value.trim());
    }

    const res = await fetch('/api/parse-brief', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    state.parsedBrief = data;
    renderBriefReview(data);
    showStep('brief-review');
  } catch (err) {
    alert('Parse failed: ' + err.message);
  } finally {
    setLoading(parseBriefBtn, false, '✦ Parse & Pre-fill');
  }
});

$('back-to-brief')?.addEventListener('click', () => showStep(0));

$('confirm-review-btn')?.addEventListener('click', () => {
  const b = state.parsedBrief?.brand || {};
  const p = state.parsedBrief?.persona || {};

  // Pre-fill brand fields
  const bv = field => b[field]?.value || '';
  $('brand-name').value    = bv('name');
  $('brand-website').value = bv('website');
  $('b-positioning').value = bv('positioning');
  $('b-value-prop').value  = bv('valueProposition');
  $('b-product').value     = bv('productOffering');
  $('b-audience').value    = bv('targetAudience');
  $('b-voice').value       = bv('brandVoice');
  $('b-tagline').value     = bv('tagline');
  $('b-competitive').value = (bv('competitiveSet') ? b.competitiveSet.value : []).join(', ');
  $('b-themes').value      = (bv('creativeThemes')  ? b.creativeThemes.value  : []).join(', ');
  buildColorInputs(b.colors?.value || [], 'brand-colors-grid');

  state.brand = {
    name:             bv('name'),
    website:          bv('website'),
    positioning:      bv('positioning'),
    valueProposition: bv('valueProposition'),
    productOffering:  bv('productOffering'),
    targetAudience:   bv('targetAudience'),
    brandVoice:       bv('brandVoice'),
    tagline:          bv('tagline'),
    competitiveSet:   b.competitiveSet?.value || [],
    creativeThemes:   b.creativeThemes?.value  || [],
    colors:           b.colors?.value || [],
    isProductBrand:   b.isProductBrand?.value ?? true,
  };

  // Pre-build one persona from parsed data
  const pv = field => p[field]?.value || '';
  const parsedPersona = {
    id: `persona-brief-${Date.now()}`,
    name:        pv('name') || 'Primary Persona',
    demographics: {
      ageRange: pv('ageRange'),
      gender:   pv('gender'),
      income:   '',
    },
    occupation:  pv('occupation'),
    location:    pv('location'),
    description: pv('description'),
    lifestyle:   pv('lifestyle'),
    values:      pv('values') ? [pv('values')] : [],
    motivations: pv('buyingMotivation'),
    appearance:  '',
    style:       '',
    environment: '',
    interests:   { core: [] },
  };

  state.personas = [parsedPersona];
  state.selected = [parsedPersona.id];
  state.fromBrief = true;

  $('brand-results').classList.remove('hidden');
  showStep(1);
});

function sourceBadge(source) {
  const map = {
    extracted: { label: 'Found in doc', cls: 'source-extracted' },
    inferred:  { label: 'AI inferred',  cls: 'source-inferred'  },
    generated: { label: 'AI generated', cls: 'source-generated' },
  };
  const s = map[source] || map.generated;
  return `<span class="source-badge ${s.cls}">${s.label}</span>`;
}

function reviewField(label, field, type = 'text', isArray = false) {
  const val = isArray
    ? (Array.isArray(field?.value) ? field.value.join(', ') : '')
    : (field?.value ?? '');
  const src = field?.source || 'generated';
  const inputHtml = type === 'textarea'
    ? `<textarea class="review-input" data-key="${label}" rows="2">${val}</textarea>`
    : `<input type="text" class="review-input" data-key="${label}" value="${String(val).replace(/"/g, '&quot;')}">`;
  return `
    <div class="field review-field">
      <div class="review-field-label">
        <label>${label}</label>
        ${sourceBadge(src)}
      </div>
      ${inputHtml}
    </div>
  `;
}

function renderBriefReview(data) {
  const b = data.brand   || {};
  const p = data.persona || {};

  $('review-brand-fields').innerHTML = `
    ${reviewField('Brand Name',        b.name)}
    ${reviewField('Website',           b.website)}
    ${reviewField('Tagline',           b.tagline)}
    ${reviewField('Positioning',       b.positioning,      'textarea')}
    ${reviewField('Value Proposition', b.valueProposition, 'textarea')}
    ${reviewField('Product Offering',  b.productOffering,  'textarea')}
    ${reviewField('Target Audience',   b.targetAudience,   'textarea')}
    ${reviewField('Brand Voice',       b.brandVoice)}
    ${reviewField('Competitive Set',   b.competitiveSet,   'text', true)}
    ${reviewField('Creative Themes',   b.creativeThemes,   'text', true)}
  `;

  $('review-persona-fields').innerHTML = `
    ${reviewField('Name',              p.name)}
    ${reviewField('Age Range',         p.ageRange)}
    ${reviewField('Gender',            p.gender)}
    ${reviewField('Occupation',        p.occupation)}
    ${reviewField('Location',          p.location)}
    ${reviewField('Description',       p.description,      'textarea')}
    ${reviewField('Lifestyle',         p.lifestyle,        'textarea')}
    ${reviewField('Values',            p.values,           'textarea')}
    ${reviewField('Pain Points',       p.painPoints,       'textarea')}
    ${reviewField('Buying Motivation', p.buyingMotivation, 'textarea')}
  `;

  // Sync edits back into parsedBrief on input
  document.querySelectorAll('.review-input').forEach(el => {
    el.addEventListener('input', () => {
      // Fields are read directly from DOM on confirm — no extra sync needed
    });
  });
}

function setLoading(btn, loading, text) {
  if (loading) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${text}`;
  } else {
    btn.disabled = false;
    btn.textContent = text;
  }
}

/* ── Color inputs ────────────────────────────────────────────── */
function buildColorInputs(colors, containerId) {
  const container = $(containerId);
  container.innerHTML = '';
  const defaults = ['#000000', '#000000', '#000000', '#000000', '#000000'];
  const vals = colors?.length ? colors : defaults;

  vals.slice(0, 5).forEach((hex, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'color-swatch';
    wrap.innerHTML = `
      <input type="color" id="swatch-${i}" value="${hex}">
      <input type="text" id="swatch-text-${i}" value="${hex}" maxlength="7">
    `;
    container.appendChild(wrap);

    const picker = wrap.querySelector(`#swatch-${i}`);
    const text   = wrap.querySelector(`#swatch-text-${i}`);
    picker.addEventListener('input', () => { text.value = picker.value; });
    text.addEventListener('input', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(text.value)) picker.value = text.value;
    });
  });
}

function getColors(containerId) {
  return Array.from({ length: 5 }, (_, i) => {
    const v = $(`swatch-text-${i}`)?.value || '';
    return v.trim() || null;
  }).filter(Boolean);
}

/* ── Step 1: Brand Research ──────────────────────────────────── */
buildColorInputs([], 'brand-colors-grid');

$('research-btn').addEventListener('click', async () => {
  const name    = $('brand-name').value.trim();
  const website = $('brand-website').value.trim();
  if (!name || !website) return alert('Enter brand name and website first.');

  const btn = $('research-btn');
  setLoading(btn, true, 'Researching…');

  try {
    const res = await fetch('/api/research-brand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, website }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    // Populate fields
    $('b-positioning').value  = data.positioning || '';
    $('b-value-prop').value   = data.valueProposition || '';
    $('b-product').value      = data.productOffering || '';
    $('b-audience').value     = data.targetAudience || '';
    $('b-voice').value        = data.brandVoice || '';
    $('b-tagline').value      = data.tagline || '';
    $('b-competitive').value  = (data.competitiveSet || []).join(', ');
    $('b-themes').value       = (data.creativeThemes || []).join(', ');

    buildColorInputs(data.suggestedColors || [], 'brand-colors-grid');

    $('brand-results').classList.remove('hidden');
    state.brand = data;
    state.brand.name = name;
    state.brand.website = website;
  } catch (err) {
    alert('Research failed: ' + err.message + '\n\nFill in the fields manually below.');
    $('brand-results').classList.remove('hidden');
  } finally {
    setLoading(btn, false, '✦ Research Brand');
  }
});

/* ── Logo Retriever ──────────────────────────────────────────── */
function setLogoPreview(dataUrl, label, file) {
  $('logo-preview-img').src = dataUrl;
  $('logo-preview-label').textContent = label;
  $('logo-preview-area').classList.remove('hidden');
  $('logo-status-badge').textContent = '✓ Ready';
  $('logo-status-badge').style.background = 'var(--green, #22c55e)';
  $('logo-status-badge').style.color = '#fff';
  if (file) state.brand.logoFile = file;
}

function clearLogo() {
  $('logo-preview-img').src = '';
  $('logo-preview-area').classList.add('hidden');
  $('logo-status-badge').textContent = 'Not set';
  $('logo-status-badge').style.background = '';
  $('logo-status-badge').style.color = '';
  state.brand.logoFile = null;
  $('logo-upload-input').value = '';
}

$('fetch-logo-btn').addEventListener('click', async () => {
  const website = $('brand-website').value.trim();
  if (!website) return alert('Enter the brand website first.');
  const btn = $('fetch-logo-btn');
  btn.disabled = true;
  btn.textContent = 'Fetching…';
  try {
    const res = await fetch('/api/fetch-logo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ website }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    // Convert dataUrl to a File for upload
    const blob = await fetch(data.dataUrl).then(r => r.blob());
    const file = new File([blob], 'brand-logo.png', { type: blob.type });
    setLogoPreview(data.dataUrl, 'Auto-fetched from website', file);
  } catch (err) {
    alert('Could not auto-fetch logo: ' + err.message + '\n\nTry uploading manually.');
  } finally {
    btn.disabled = false;
    btn.textContent = '↓ Auto-fetch Logo';
  }
});

$('logo-upload-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => setLogoPreview(ev.target.result, 'Uploaded manually', file);
  reader.readAsDataURL(file);
});

$('logo-clear-btn').addEventListener('click', clearLogo);

$('to-step-2').addEventListener('click', () => {
  // Preserve logoFile across brand save
  const logoFile = state.brand?.logoFile || null;
  // Save brand from fields
  state.brand = {
    name:             $('brand-name').value.trim(),
    website:          $('brand-website').value.trim(),
    positioning:      $('b-positioning').value.trim(),
    valueProposition: $('b-value-prop').value.trim(),
    productOffering:  $('b-product').value.trim(),
    targetAudience:   $('b-audience').value.trim(),
    brandVoice:       $('b-voice').value.trim(),
    tagline:          $('b-tagline').value.trim(),
    competitiveSet:   $('b-competitive').value.split(',').map(s => s.trim()).filter(Boolean),
    creativeThemes:   $('b-themes').value.split(',').map(s => s.trim()).filter(Boolean),
    colors:           getColors('brand-colors-grid'),
    isProductBrand:   state.brand.isProductBrand ?? true,
    logoFile,
  };

  // If personas already exist (from brief), show them immediately
  if (state.personas.length) {
    $('persona-gen-card').classList.add('hidden');
    $('personas-list').classList.remove('hidden');
    $('to-step-3').classList.remove('hidden');
    renderPersonaCards();
  }

  showStep(2);
});

/* ── Step 2: Personas ────────────────────────────────────────── */
$('generate-personas-btn').addEventListener('click', async () => {
  const btn = $('generate-personas-btn');
  setLoading(btn, true, 'Generating personas…');

  try {
    const res = await fetch('/api/generate-personas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand: state.brand, count: 3 }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    state.personas = data.map((p, i) => ({ ...p, id: p.id || `persona-${i}` }));
    state.selected = state.personas.map(p => p.id); // all selected by default

    renderPersonaCards();
    $('persona-gen-card').classList.add('hidden');
    $('personas-list').classList.remove('hidden');
    $('to-step-3').classList.remove('hidden');
  } catch (err) {
    alert('Persona generation failed: ' + err.message);
  } finally {
    setLoading(btn, false, '✦ Generate Personas');
  }
});

function renderSceneConfigPanel(persona) {
  const sc = persona.sceneConfig || {};
  const bp = sc.basePersona || {};
  const worlds     = sc.worlds     || [''];
  const activities = sc.activities || [''];
  const wardrobe   = sc.wardrobe   || [''];
  const rowCount   = Math.max(worlds.length, activities.length, wardrobe.length, 1);

  const bannerScene = sc.bannerScene ?? 0;
  const rows = Array.from({ length: rowCount }, (_, i) => `
    <div class="scene-row">
      <div class="scene-row-num">Scene ${i+1}</div>
      <input type="radio" class="scene-banner-radio" name="sc-banner-${persona.id}" id="sc-banner-${i}-${persona.id}" value="${i}" ${bannerScene === i ? 'checked' : ''}>
      <input type="text" placeholder="World / environment" id="sc-world-${i}-${persona.id}" value="${worlds[i] || ''}">
      <input type="text" placeholder="What they're doing" id="sc-activity-${i}-${persona.id}" value="${activities[i] || ''}">
      <input type="text" placeholder="What they're wearing" id="sc-wardrobe-${i}-${persona.id}" value="${wardrobe[i] || ''}">
    </div>
  `).join('');

  const socialOptions = ['Alone','With partner','With partner and kids','With kids','With close friends','In a group'];

  return `
    <div class="scene-config-panel" id="scene-panel-${persona.id}">
      <div class="scene-config-header">
        <div class="scene-config-header-info">
          <h4>Scene Configuration</h4>
          <p>${persona.name} · Define the visual world for asset generation</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn btn-primary btn-sm scene-ai-btn" onclick="generateSceneForPersona('${persona.id}')">✦ AI Generate</button>
          <button class="scene-config-close" onclick="openSceneConfig('${persona.id}')">×</button>
        </div>
      </div>

      <div class="scene-config-body">

        <div class="scene-base-section">
          <div class="scene-layer-label">Base Persona</div>
          <div class="scene-base-fields">
            <input type="text" placeholder="Age" id="sc-age-${persona.id}" value="${bp.age || ''}">
            <input type="text" placeholder="Gender" id="sc-gender-${persona.id}" value="${bp.gender || ''}">
            <input type="text" placeholder="Ethnicity" id="sc-ethnicity-${persona.id}" value="${bp.ethnicity || ''}">
            <input type="text" placeholder="Body type / build" id="sc-bodytype-${persona.id}" value="${bp.bodyType || ''}">
            <input type="text" placeholder="Distinctive features" id="sc-features-${persona.id}" value="${bp.distinctiveFeatures || ''}">
          </div>
        </div>

        <div class="scene-scenes-section">
          <div class="scene-layer-label">World · Activity · Wardrobe</div>
          <div class="scene-layer-sublabel">Each row is one complete scene. All three inputs together build the image prompt.</div>
          <div class="scene-row-header">
            <span></span>
            <span class="scene-col-banner">Banner</span>
            <span class="scene-col-header">Their World</span>
            <span class="scene-col-header">Activity</span>
            <span class="scene-col-header">Wardrobe</span>
          </div>
          <div class="scene-rows" id="sc-rows-${persona.id}">${rows}</div>
          <button class="scene-add-row" onclick="addSceneRow('${persona.id}')">+ Add another scene</button>

          <div class="scene-social-row">
            <div class="scene-layer-label">Social Context</div>
            <select id="sc-social-${persona.id}">
              ${socialOptions.map(o => `<option value="${o}" ${(sc.socialContext||'Alone')===o?'selected':''}>${o}</option>`).join('')}
            </select>
          </div>
        </div>

      </div>

      <div class="scene-config-actions">
        <button class="btn btn-ghost btn-sm" onclick="openSceneConfig('${persona.id}')">Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="saveSceneConfig('${persona.id}')">Save Scene Config</button>
      </div>
    </div>
  `;
}

window.generateSceneForPersona = async function(personaId) {
  const persona = state.personas.find(p => p.id === personaId);
  if (!persona) return;

  const btn = document.querySelector(`#scene-panel-${personaId} .scene-ai-btn`);
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Generating…'; }

  try {
    const res = await fetch('/api/generate-scene-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand: state.brand, persona }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    // Fill base persona fields
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    const bp = data.basePersona || {};
    set(`sc-age-${personaId}`,       bp.age);
    set(`sc-gender-${personaId}`,    bp.gender);
    set(`sc-ethnicity-${personaId}`, bp.ethnicity);
    set(`sc-bodytype-${personaId}`,  bp.bodyType);
    set(`sc-features-${personaId}`,  bp.distinctiveFeatures);

    // Rebuild scene rows
    const rowsContainer = document.getElementById(`sc-rows-${personaId}`);
    if (rowsContainer) {
      const worlds     = data.worlds     || [];
      const activities = data.activities || [];
      const wardrobe   = data.wardrobe   || [];
      const count = Math.max(worlds.length, activities.length, wardrobe.length);
      rowsContainer.innerHTML = '';
      for (let i = 0; i < count; i++) {
        rowsContainer.insertAdjacentHTML('beforeend', `
          <div class="scene-row">
            <div class="scene-row-num">Scene ${i+1}</div>
            <input type="radio" class="scene-banner-radio" name="sc-banner-${personaId}" id="sc-banner-${i}-${personaId}" value="${i}" ${i === 0 ? 'checked' : ''}>
            <input type="text" placeholder="World / environment" id="sc-world-${i}-${personaId}" value="${worlds[i] || ''}">
            <input type="text" placeholder="What they're doing" id="sc-activity-${i}-${personaId}" value="${activities[i] || ''}">
            <input type="text" placeholder="What they're wearing" id="sc-wardrobe-${i}-${personaId}" value="${wardrobe[i] || ''}">
          </div>
        `);
      }
    }

    // Set social context
    const socialEl = document.getElementById(`sc-social-${personaId}`);
    if (socialEl && data.socialContext) socialEl.value = data.socialContext;

  } catch (err) {
    alert('Scene generation failed: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '✦ AI Generate'; }
  }
};

window.openSceneConfig = function(personaId) {
  const card = $(`card-${personaId}`);
  if (!card) return;
  const existing = card.querySelector('.scene-config-panel');
  if (existing) {
    existing.remove();
    card.classList.remove('scene-open');
  } else {
    const persona = state.personas.find(p => p.id === personaId);
    card.classList.add('scene-open');
    card.insertAdjacentHTML('beforeend', renderSceneConfigPanel(persona));
  }
};

window.addSceneRow = function(personaId) {
  const container = $(`sc-rows-${personaId}`);
  if (!container) return;
  const i = container.children.length;
  if (i >= 3) return; // max 3 scenes
  container.insertAdjacentHTML('beforeend', `
    <div class="scene-row">
      <div class="scene-row-num">Scene ${i+1}</div>
      <input type="radio" class="scene-banner-radio" name="sc-banner-${personaId}" id="sc-banner-${i}-${personaId}" value="${i}">
      <input type="text" placeholder="World / environment" id="sc-world-${i}-${personaId}" value="">
      <input type="text" placeholder="What they're doing" id="sc-activity-${i}-${personaId}" value="">
      <input type="text" placeholder="What they're wearing" id="sc-wardrobe-${i}-${personaId}" value="">
    </div>
  `);
};

window.saveSceneConfig = function(personaId) {
  const persona = state.personas.find(p => p.id === personaId);
  if (!persona) return;

  const val = id => $(id)?.value?.trim() || '';
  const rowCount = $(`sc-rows-${personaId}`)?.children.length || 1;

  const worlds = [], activities = [], wardrobe = [];
  for (let i = 0; i < rowCount; i++) {
    const w = val(`sc-world-${i}-${personaId}`);
    const a = val(`sc-activity-${i}-${personaId}`);
    const wr = val(`sc-wardrobe-${i}-${personaId}`);
    if (w || a || wr) { worlds.push(w); activities.push(a); wardrobe.push(wr); }
  }

  const bannerRadio = document.querySelector(`input[name="sc-banner-${personaId}"]:checked`);
  const bannerScene = bannerRadio ? parseInt(bannerRadio.value) : 0;

  persona.sceneConfig = {
    basePersona: {
      age:                val(`sc-age-${personaId}`),
      gender:             val(`sc-gender-${personaId}`),
      ethnicity:          val(`sc-ethnicity-${personaId}`),
      bodyType:           val(`sc-bodytype-${personaId}`),
      distinctiveFeatures: val(`sc-features-${personaId}`),
    },
    worlds,
    activities,
    wardrobe,
    socialContext: $(`sc-social-${personaId}`)?.value || 'Alone',
    bannerScene,
  };

  renderPersonaCards();
};

function renderPersonaCards() {
  const container = $('persona-cards');
  container.innerHTML = '';

  state.personas.forEach(persona => {
    const isSelected = state.selected.includes(persona.id);
    const hasScene = !!persona.sceneConfig?.worlds?.length;
    const card = document.createElement('div');
    card.className = `persona-card ${isSelected ? 'selected' : ''}`;
    card.id = `card-${persona.id}`;

    const initial = persona.name?.[0]?.toUpperCase() || '?';
    const age = persona.demographics?.ageRange || '';
    const gender = persona.demographics?.gender || '';
    const occupation = persona.occupation || '';
    const income = persona.demographics?.income || '';

    const avatarHtml = persona.avatarUrl
      ? `<img src="${persona.avatarUrl}" class="persona-avatar-thumb" alt="${persona.name}">`
      : `<div class="persona-initial">${initial}</div>`;

    card.innerHTML = `
      <div class="persona-card-header">
        ${avatarHtml}
        <div class="persona-card-meta">
          <h3>${persona.name}</h3>
          <p>${[age, gender].filter(Boolean).join(' · ')}</p>
        </div>
        <div class="persona-checkbox ${isSelected ? 'checked' : ''}" data-id="${persona.id}">
          ${isSelected ? '✓' : ''}
        </div>
      </div>
      <p class="persona-description">${persona.description}</p>
      <div class="persona-tags">
        ${occupation ? `<span class="tag">${occupation}</span>` : ''}
        ${income ? `<span class="tag">${income}</span>` : ''}
        ${(persona.interests?.core || []).slice(0, 2).map(i => `<span class="tag">${i}</span>`).join('')}
      </div>
      <div class="persona-card-actions">
        <button class="btn btn-outline btn-sm" onclick="editPersona('${persona.id}')">Edit</button>
        <button class="btn btn-ghost btn-sm" onclick="openSceneConfig('${persona.id}')">${hasScene ? 'Edit Scene' : 'Edit Scene'}</button>
        <button class="btn btn-ghost btn-sm" onclick="removePersona('${persona.id}')">Remove</button>
        ${hasScene ? '<span class="scene-configured-badge">✓ Scene Configured</span>' : ''}
      </div>
      ${!hasScene ? `
      <div class="scene-required-prompt">
        <div class="scene-required-prompt-text">
          <div class="scene-required-prompt-title">Scene Configuration Required</div>
          <div class="scene-required-prompt-sub">Define this persona's visual world before generating assets</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="openSceneConfig('${persona.id}')">✦ Configure</button>
      </div>` : ''}
    `;

    card.querySelector('.persona-checkbox').addEventListener('click', () => togglePersona(persona.id));
    container.appendChild(card);
  });

  updateNextButton();
}

function updateNextButton() {
  const btn = $('to-step-3');
  if (!btn) return;
  const selected = state.personas.filter(p => state.selected.includes(p.id));
  const allConfigured = selected.length > 0 && selected.every(p => p.sceneConfig);
  btn.disabled = !allConfigured;
}

function togglePersona(id) {
  if (state.selected.includes(id)) {
    if (state.selected.length <= 1) return; // keep at least 1
    state.selected = state.selected.filter(s => s !== id);
  } else {
    state.selected.push(id);
  }
  renderPersonaCards();
}

window.removePersona = function(id) {
  if (state.personas.length <= 1) return alert('You need at least one persona.');
  state.personas = state.personas.filter(p => p.id !== id);
  state.selected = state.selected.filter(s => s !== id);
  renderPersonaCards();
};

$('to-step-3').addEventListener('click', async () => {
  if (!state.selected.length) return alert('Select at least one persona.');
  const selected = state.personas.filter(p => state.selected.includes(p.id));

  renderStrategyCards(selected);
  showStep(3);

  // Auto-generate strategy if coming from brief and none exists yet
  if (state.fromBrief && !state.strategies.length) {
    const btn = $('generate-strategy-btn');
    setLoading(btn, true, 'Building strategy…');
    try {
      const res = await fetch('/api/generate-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand: state.brand, personas: selected }),
      });
      const data = await res.json();
      if (!data.error) {
        state.strategies = data;
        renderStrategyCards(selected);
      }
    } catch {}
    setLoading(btn, false, '✦ AI Generate Strategy');
  }
});
$('back-to-1').addEventListener('click', () => showStep(1));

function addPersonaManually() {
  const newId = `persona-manual-${Date.now()}`;
  const blank = {
    id: newId, name: 'New Persona',
    demographics: { ageRange: '', gender: '', income: '' },
    occupation: '', description: '', appearance: '',
    style: '', environment: '', values: [], motivations: '',
    interests: { core: [] },
  };
  state.personas.push(blank);
  state.selected.push(newId);
  $('persona-gen-card').classList.add('hidden');
  $('personas-list').classList.remove('hidden');
  $('to-step-3').classList.remove('hidden');
  renderPersonaCards();
  editPersona(newId);
}

$('add-persona-manually-btn').addEventListener('click', addPersonaManually);
$('add-another-btn').addEventListener('click', addPersonaManually);

/* ── Step 2: Edit Persona Modal ──────────────────────────────── */
window.editPersona = function(id) {
  const persona = state.personas.find(p => p.id === id);
  if (!persona) return;

  const body = $('modal-body');
  body.innerHTML = `
    <div class="field"><label>Name</label><input id="me-name" type="text" value="${persona.name || ''}"></div>
    <div class="field"><label>Age Range</label><input id="me-age" type="text" value="${persona.demographics?.ageRange || ''}"></div>
    <div class="field"><label>Gender</label><input id="me-gender" type="text" value="${persona.demographics?.gender || ''}"></div>
    <div class="field"><label>Income</label><input id="me-income" type="text" value="${persona.demographics?.income || ''}"></div>
    <div class="field"><label>Occupation</label><input id="me-occupation" type="text" value="${persona.occupation || ''}"></div>
    <div class="field"><label>Location</label><input id="me-location" type="text" value="${persona.location || ''}"></div>
    <div class="field"><label>Description</label><textarea id="me-description" rows="3">${persona.description || ''}</textarea></div>
    <div class="field"><label>Appearance (for image generation)</label><textarea id="me-appearance" rows="3">${persona.appearance || ''}</textarea></div>
    <div class="field"><label>Style / Wardrobe</label><input id="me-style" type="text" value="${persona.style || ''}"></div>
    <div class="field"><label>Environment</label><input id="me-environment" type="text" value="${persona.environment || ''}"></div>
    <div class="field"><label>Values (comma-separated)</label><input id="me-values" type="text" value="${(persona.values || []).join(', ')}"></div>
    <div class="field"><label>Motivations</label><textarea id="me-motivations" rows="2">${persona.motivations || ''}</textarea></div>
  `;

  $('edit-modal').classList.remove('hidden');

  $('modal-save').onclick = () => {
    const p = state.personas.find(p => p.id === id);
    p.name = $('me-name').value.trim();
    if (!p.demographics) p.demographics = {};
    p.demographics.ageRange = $('me-age').value.trim();
    p.demographics.gender = $('me-gender').value.trim();
    p.demographics.income = $('me-income').value.trim();
    p.occupation = $('me-occupation').value.trim();
    p.location = $('me-location').value.trim();
    p.description = $('me-description').value.trim();
    p.appearance = $('me-appearance').value.trim();
    p.style = $('me-style').value.trim();
    p.environment = $('me-environment').value.trim();
    p.values = $('me-values').value.split(',').map(s => s.trim()).filter(Boolean);
    p.motivations = $('me-motivations').value.trim();
    $('edit-modal').classList.add('hidden');
    renderPersonaCards();
  };
};

$('modal-close').addEventListener('click', () => $('edit-modal').classList.add('hidden'));
$('modal-cancel').addEventListener('click', () => $('edit-modal').classList.add('hidden'));

/* ── Step 3: Strategy ────────────────────────────────────────── */
function syncStrategyFromDOM(personaId) {
  const lines = id => ($(id)?.value || '').split('\n').map(s => s.trim()).filter(Boolean);
  const updated = {
    personaId,
    personaName: state.personas.find(p => p.id === personaId)?.name || '',
    valueProps:       lines(`strat-vp-${personaId}`),
    buyingTriggers:   lines(`strat-bt-${personaId}`),
    creativeDirection: $(`strat-cd-${personaId}`)?.value?.trim() || '',
    emotionalThemes:  lines(`strat-et-${personaId}`),
    ctas:             lines(`strat-cta-${personaId}`),
    sampleMessaging:  lines(`strat-msg-${personaId}`),
    storyWorlds:      lines(`strat-sw-${personaId}`),
  };
  const idx = state.strategies.findIndex(s => s.personaId === personaId || s.personaName === updated.personaName);
  if (idx >= 0) state.strategies[idx] = updated;
  else state.strategies.push(updated);
  return updated;
}

window.toggleStrategyEditMode = function(personaId) {
  const block = document.querySelector(`[data-persona-id="${personaId}"]`);
  if (!block) return;
  const isEditing = block.dataset.editMode === 'true';
  const persona = state.personas.find(p => p.id === personaId);

  if (isEditing) {
    const strat = syncStrategyFromDOM(personaId);
    block.querySelector('.strategy-persona-body').innerHTML = renderStrategyViewBody(persona, strat);
    block.querySelector('.strategy-edit-btn').textContent = 'Edit';
    block.dataset.editMode = 'false';
  } else {
    const strat = state.strategies.find(s => s.personaId === personaId || s.personaName === persona?.name) || {};
    block.querySelector('.strategy-persona-body').innerHTML = renderStrategyEditBody(persona, strat);
    block.querySelector('.strategy-edit-btn').textContent = 'Done';
    block.dataset.editMode = 'true';
  }
};

function renderStrategyViewBody(persona, strat) {
  const vp  = (strat.valueProps || []).map(stripMarkdown);
  const bt  = (strat.buyingTriggers || []).map(stripMarkdown);
  const cd  = stripMarkdown(strat.creativeDirection || '');
  const et  = (strat.emotionalThemes || []).map(stripMarkdown);
  const cta = (strat.ctas || []).map(stripMarkdown);
  const msg = (strat.sampleMessaging || []).map(stripMarkdown);
  const sw  = (strat.storyWorlds || []).map(stripMarkdown);
  const nums = ['①','②','③','④','⑤'];
  const empty = text => `<p class="strat-empty">${text}</p>`;

  return `
    <div class="strategy-two-col">
      <div class="strategy-view-section">
        <h4>Value Props</h4>
        <div class="vp-cards">
          ${vp.length ? vp.map((v,i) => `<div class="vp-card"><span class="vp-number">${nums[i]||''}</span><span class="vp-text">${v}</span></div>`).join('') : empty('None yet — generate strategy or click Edit')}
        </div>
      </div>
      <div class="strategy-view-section">
        <h4>Buying Triggers</h4>
        <div class="trigger-list">
          ${bt.length ? bt.map(t => `<div class="trigger-item">${t}</div>`).join('') : empty('None yet')}
        </div>
      </div>
    </div>

    <div class="strategy-creative-divider">
      <span class="strategy-creative-label">Creative Strategy</span>
    </div>

    <div class="strategy-view-section">
      <h4>Creative Direction</h4>
      ${cd ? `<div class="creative-direction-box">${cd}</div>` : empty('None yet')}
    </div>

    <div class="strategy-two-col">
      <div class="strategy-view-section">
        <h4>Emotional Themes</h4>
        <div class="theme-pills">
          ${et.length ? et.map(t => `<span class="theme-pill">${t}</span>`).join('') : empty('None yet')}
        </div>
      </div>
      <div class="strategy-view-section">
        <h4>CTAs</h4>
        <div class="cta-previews">
          ${cta.length ? cta.map(c => `<div class="cta-preview">${c}</div>`).join('') : empty('None yet')}
        </div>
      </div>
    </div>

    <div class="strategy-view-section">
      <h4>Sample Messaging</h4>
      <div class="message-cards">
        ${msg.length ? msg.map(m => `<div class="message-card">${m}</div>`).join('') : empty('None yet — generate strategy to populate')}
      </div>
    </div>

    <div class="strategy-view-section">
      <h4>Potential Story Worlds</h4>
      <div class="story-worlds-grid">
        ${sw.length ? sw.map((s,i) => `<div class="story-card"><div class="story-card-num">Scene 0${i+1}</div><div class="story-card-text">${s}</div></div>`).join('') : empty('None yet')}
      </div>
    </div>
  `;
}

function renderStrategyEditBody(persona, strat) {
  const vp  = (strat.valueProps || []).map(stripMarkdown).join('\n');
  const bt  = (strat.buyingTriggers || []).map(stripMarkdown).join('\n');
  const cd  = stripMarkdown(strat.creativeDirection || '');
  const et  = (strat.emotionalThemes || []).map(stripMarkdown).join('\n');
  const cta = (strat.ctas || []).map(stripMarkdown).join('\n');
  const msg = (strat.sampleMessaging || []).map(stripMarkdown).join('\n');
  const sw  = (strat.storyWorlds || []).map(stripMarkdown).join('\n');

  return `
    <div class="strategy-two-col">
      <div class="strategy-section">
        <h4>Value Props</h4>
        <textarea class="strategy-input" id="strat-vp-${persona.id}" rows="6"
          placeholder="Enter value propositions, one per line…">${vp}</textarea>
      </div>
      <div class="strategy-section">
        <h4>Buying Triggers</h4>
        <textarea class="strategy-input" id="strat-bt-${persona.id}" rows="6"
          placeholder="Enter buying triggers, one per line…">${bt}</textarea>
      </div>
    </div>

    <div class="strategy-creative-divider">
      <span class="strategy-creative-label">Creative Strategy</span>
    </div>

    <div class="strategy-section">
      <h4>Creative Direction</h4>
      <textarea class="strategy-input" id="strat-cd-${persona.id}" rows="3"
        placeholder="Visual tone, emotional register, photography style, overall aesthetic…">${cd}</textarea>
    </div>

    <div class="strategy-two-col">
      <div class="strategy-section">
        <h4>Emotional Themes</h4>
        <textarea class="strategy-input" id="strat-et-${persona.id}" rows="4"
          placeholder="Core emotional territories, one per line…">${et}</textarea>
      </div>
      <div class="strategy-section">
        <h4>CTAs</h4>
        <textarea class="strategy-input" id="strat-cta-${persona.id}" rows="4"
          placeholder="Persona-specific calls-to-action, one per line…">${cta}</textarea>
      </div>
    </div>

    <div class="strategy-section">
      <h4>Sample Messaging</h4>
      <textarea class="strategy-input" id="strat-msg-${persona.id}" rows="5"
        placeholder="Ad headlines or copy lines, one per line…">${msg}</textarea>
    </div>

    <div class="strategy-section">
      <h4>Potential Story Worlds</h4>
      <textarea class="strategy-input" id="strat-sw-${persona.id}" rows="5"
        placeholder="Campaign narrative scenarios, one per line…">${sw}</textarea>
    </div>
  `;
}

function renderStrategyCards(personas) {
  const container = $('strategy-columns');
  container.innerHTML = '';

  personas.forEach(persona => {
    const strat = state.strategies.find(s => s.personaId === persona.id || s.personaName === persona.name) || {};

    const block = document.createElement('div');
    block.className = 'strategy-persona-block';
    block.dataset.personaId = persona.id;
    block.dataset.editMode = 'false';
    block.innerHTML = `
      <div class="strategy-persona-header">
        <div class="header-text">
          <h3>${persona.name}</h3>
          <p>${[persona.demographics?.ageRange, persona.demographics?.gender, persona.occupation].filter(Boolean).join(' · ')}</p>
        </div>
        <button class="strategy-edit-btn" onclick="toggleStrategyEditMode('${persona.id}')">Edit</button>
      </div>
      <div class="strategy-persona-body">
        ${renderStrategyViewBody(persona, strat)}
      </div>
    `;
    container.appendChild(block);
  });
}

$('generate-strategy-btn').addEventListener('click', async () => {
  const btn = $('generate-strategy-btn');
  const selected = state.personas.filter(p => state.selected.includes(p.id));
  setLoading(btn, true, 'Building strategy…');

  try {
    const res = await fetch('/api/generate-strategy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand: state.brand, personas: selected }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    state.strategies = data;
    // Re-render all cards in view mode with new AI data
    renderStrategyCards(selected);
  } catch (err) {
    alert('Strategy generation failed: ' + err.message);
  } finally {
    setLoading(btn, false, '✦ AI Generate Strategy');
  }
});

$('to-step-4').addEventListener('click', () => {
  const selected = state.personas.filter(p => state.selected.includes(p.id));

  // Sync any persona blocks currently in edit mode before proceeding
  selected.forEach(persona => {
    const block = document.querySelector(`[data-persona-id="${persona.id}"]`);
    if (block?.dataset.editMode === 'true') syncStrategyFromDOM(persona.id);
  });

  const preview = $('persona-queue-preview');
  preview.innerHTML = selected.map(p => `
    <div class="queue-item">
      <div class="queue-dot"></div>
      <span>${p.name} — ${p.demographics?.ageRange || ''}, ${p.occupation || ''}</span>
    </div>
  `).join('');
  showStep(4);
});
$('back-to-2').addEventListener('click', () => showStep(2));

/* ── Step 4: Product Upload + Generate ──────────────────────── */
const fileInput   = $('product-file');
const uploadZone  = $('upload-zone');

fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));

uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  const f = e.dataTransfer.files[0];
  if (f) { fileInput.files = e.dataTransfer.files; handleFile(f); }
});

function handleFile(file) {
  if (!file) return;
  state.productFile = file;
  $('preview-img').src = URL.createObjectURL(file);
  $('preview-name').textContent = file.name;
  $('preview-size').textContent = (file.size / 1024).toFixed(0) + ' KB';
  $('upload-preview').classList.remove('hidden');
  $('generate-assets-btn').disabled = false;
}

$('remove-product-btn')?.addEventListener('click', () => {
  state.productFile = null;
  $('product-file').value = '';
  $('upload-preview').classList.add('hidden');
  $('upload-zone').classList.remove('hidden');
});

$('generate-assets-btn').addEventListener('click', async () => {
  const selected = state.personas.filter(p => state.selected.includes(p.id));

  const btn = $('generate-assets-btn');
  setLoading(btn, true, 'Starting…');

  const formData = new FormData();
  formData.append('brand', JSON.stringify(state.brand));
  formData.append('personas', JSON.stringify(selected));
  if (state.productFile) formData.append('productImage', state.productFile);
  if (state.brand.logoFile) formData.append('logoFile', state.brand.logoFile);

  try {
    const res = await fetch('/api/generate', { method: 'POST', body: formData });
    const { jobId, error } = await res.json();
    if (error) throw new Error(error);

    state.jobId = jobId;
    state.outputs = {};
    selected.forEach(p => { state.outputs[p.name] = []; });

    showStep('progress');
    buildProgressUI(selected);
    listenToProgress(jobId, selected);
  } catch (err) {
    alert('Error: ' + err.message);
    setLoading(btn, false, '✦ Generate Assets');
  }
});

$('back-to-3').addEventListener('click', () => showStep(3));
$('back-to-review').addEventListener('click', () => showStep(3));

/* ── Progress ────────────────────────────────────────────────── */
const STEP_ICON = { pending: '○', running: '◉', done: '✓', error: '✗' };

function buildProgressUI(personas) {
  const list = $('persona-progress-list');
  list.innerHTML = '';

  personas.forEach(p => {
    const block = document.createElement('div');
    block.className = 'persona-progress-block status-queued';
    block.id = `progress-${p.id}`;
    block.innerHTML = `
      <div class="persona-progress-header">
        <div class="persona-status-icon">○</div>
        <div class="persona-progress-name">${p.name}</div>
        <div class="persona-progress-status">Queued</div>
      </div>
      <div class="persona-steps" id="steps-${p.id}"></div>
    `;
    list.appendChild(block);
  });
}

function updatePersonaBlock(personaName, status, steps) {
  const persona = state.personas.find(p => p.name === personaName);
  if (!persona) return;

  const block = $(`progress-${persona.id}`);
  if (!block) return;

  block.className = `persona-progress-block status-${status}`;
  block.querySelector('.persona-status-icon').textContent = status === 'done' ? '✓' : status === 'running' ? '◉' : '○';
  block.querySelector('.persona-progress-status').textContent =
    status === 'done' ? '✓ Complete' : status === 'running' ? 'Generating…' : 'Queued';

  if (steps) {
    const stepsEl = $(`steps-${persona.id}`);
    stepsEl.innerHTML = steps.map(s => `
      <div class="mini-step ${s.status}">
        <span class="mini-icon">${STEP_ICON[s.status] || '○'}</span>
        <span>${s.name}${s.message ? ' — ' + s.message : ''}</span>
      </div>
    `).join('');
  }
}

function listenToProgress(jobId, personas) {
  const es = new EventSource(`/api/progress/${jobId}`);

  es.onmessage = e => {
    const data = JSON.parse(e.data);

    if (data.type === 'state') {
      data.job.personas.forEach(p => updatePersonaBlock(p.name, p.status, p.steps));

    } else if (data.type === 'persona-start') {
      updatePersonaBlock(data.name, 'running', []);
      $('step-progress').querySelector('p').textContent =
        `Generating ${data.name} (${data.index + 1} of ${data.total})…`;

    } else if (data.type === 'step') {
      updatePersonaBlock(data.personaName, 'running', data.steps);

    } else if (data.type === 'avatar-ready') {
      showAvatarApproval(data.personaName, data.url, jobId);

    } else if (data.type === 'persona-done') {
      removeAvatarApproval(data.name);
      updatePersonaBlock(data.name, 'done');

    } else if (data.type === 'output') {
      state.outputs = data.outputs;
      // If the avatar just landed, store it on the persona for card display
      const latestOutputs = data.outputs[data.personaName] || [];
      const avatarOutput = latestOutputs.find(o => o.name === 'Avatar — Full Body');
      if (avatarOutput) {
        const p = state.personas.find(p => p.name === data.personaName);
        if (p) p.avatarUrl = avatarOutput.url;
      }

    } else if (data.type === 'done') {
      es.close();
      state.outputs = data.outputs;
      $('step-progress').querySelector('h2').textContent = 'All Assets Ready ✓';
      $('step-progress').querySelector('p').textContent = 'Redirecting to your gallery…';
      // Show "→ View Assets" on all review steps
      document.querySelectorAll('.view-assets-btn').forEach(btn => btn.classList.remove('hidden'));
      setTimeout(() => {
        showStep('output');
        buildOutputGallery(personas);
      }, 1000);

    } else if (data.type === 'error') {
      es.close();
      $('step-progress').querySelector('p').textContent = 'Error: ' + data.message;
    }
  };

  es.onerror = () => es.close();
}

/* ── Avatar Approval ─────────────────────────────────────────── */
function showAvatarApproval(personaName, avatarUrl, jobId) {
  const persona = state.personas.find(p => p.name === personaName);
  if (!persona) return;

  // Remove any existing approval card for this persona
  removeAvatarApproval(personaName);

  const block = $(`progress-${persona.id}`);
  if (!block) return;

  const approval = document.createElement('div');
  approval.className = 'avatar-approval';
  approval.id = `avatar-approval-${persona.id}`;
  approval.innerHTML = `
    <div class="avatar-approval-preview">
      <img src="${avatarUrl}?t=${Date.now()}" alt="Avatar preview">
    </div>
    <div class="avatar-approval-body">
      <p>Avatar generated for <strong>${personaName}</strong>. Does this look right? Approve to continue or describe changes for a new version.</p>
      <textarea
        id="regen-notes-${persona.id}"
        class="regen-notes-input"
        placeholder="Optional: describe what to change (e.g. &quot;make the outfit more formal&quot;, &quot;lighter skin tone&quot;)…"
        rows="2"
      ></textarea>
      <div class="avatar-approval-actions">
        <button class="btn btn-primary" onclick="submitAvatarDecision('${personaName}', '${jobId}', 'approve')">
          ✓ Approve &amp; Continue
        </button>
        <button class="btn btn-outline" onclick="submitAvatarDecision('${personaName}', '${jobId}', 'regenerate', document.getElementById('regen-notes-${persona.id}').value)">
          ↺ Regenerate
        </button>
      </div>
    </div>
  `;
  block.appendChild(approval);
  block.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function removeAvatarApproval(personaName) {
  const persona = state.personas.find(p => p.name === personaName);
  if (!persona) return;
  $(`avatar-approval-${persona.id}`)?.remove();
}

window.submitAvatarDecision = async function(personaName, jobId, decision, notes = '') {
  const approval = document.getElementById(`avatar-approval-${state.personas.find(p => p.name === personaName)?.id}`);
  if (approval) {
    approval.querySelector('.avatar-approval-actions').innerHTML =
      `<span class="spinner"></span> <span style="font-size:13px;color:var(--muted)">${decision === 'approve' ? 'Continuing…' : 'Regenerating…'}</span>`;
  }

  await fetch(`/api/avatar-decision/${jobId}/${encodeURIComponent(personaName)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, notes: notes.trim() }),
  });

  if (decision === 'regenerate') removeAvatarApproval(personaName);
};

/* ── Output Gallery ──────────────────────────────────────────── */
const ASSET_HIDDEN = new Set(['Brand Logo', 'Product Hero', 'Aspiration Tile']);

// Asset display config: label, section, layout hint
const ASSET_CONFIG = {
  'Mood Board':                 { section: 'hero',        aspect: 'square' },
  'Scene Banner':               { section: 'hero',        aspect: 'banner' },
  'Avatar — Full Body':         { section: 'portraits',   aspect: 'portrait' },
  'Headshot — White Backdrop':  { section: 'portraits',   aspect: 'square' },
  'Headshot — Bokeh Lifestyle': { section: 'portraits',   aspect: 'square' },
};

function buildOutputGallery(personas) {
  const tabs = $('persona-tabs');
  tabs.innerHTML = '';

  personas.forEach((p, i) => {
    const tab = document.createElement('div');
    tab.className = `persona-tab ${i === 0 ? 'active' : ''}`;
    tab.textContent = p.name;
    tab.addEventListener('click', () => {
      document.querySelectorAll('.persona-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderAssets(p.name);
    });
    tabs.appendChild(tab);
  });

  renderAssets(personas[0].name);
}

function renderAssets(personaName) {
  const grid = $('asset-grid');
  const outputs = state.outputs[personaName] || [];
  grid.innerHTML = '';

  if (!outputs.length) {
    grid.innerHTML = '<p style="color:var(--muted);font-size:14px;padding:24px 0">No assets generated for this persona.</p>';
    return;
  }

  const visible = outputs.filter(o => !ASSET_HIDDEN.has(o.name));

  const moodBoard  = visible.find(o => o.name === 'Mood Board');
  const banner     = visible.find(o => o.name === 'Scene Banner');
  const portraits  = visible.filter(o => ['Avatar — Full Body','Avatar — Transparent PNG','Headshot — White Backdrop','Headshot — Bokeh Lifestyle'].includes(o.name));
  const rest       = visible.filter(o => !['Mood Board','Scene Banner','Avatar — Full Body','Avatar — Transparent PNG','Headshot — White Backdrop','Headshot — Bokeh Lifestyle'].includes(o.name));

  // ── Hero row: Mood Board + Banner ──────────────────────────────
  if (moodBoard || banner) {
    const heroSection = document.createElement('div');
    heroSection.className = 'gallery-section gallery-hero';

    if (moodBoard) heroSection.appendChild(makeAssetCard(moodBoard, 'mood-board'));
    if (banner)    heroSection.appendChild(makeAssetCard(banner, 'banner'));

    grid.appendChild(heroSection);
  }

  // ── Portrait row ───────────────────────────────────────────────
  if (portraits.length) {
    const label = document.createElement('div');
    label.className = 'gallery-section-label';
    label.textContent = 'Persona Portraits';
    grid.appendChild(label);

    const row = document.createElement('div');
    row.className = 'gallery-section gallery-portraits';
    portraits.forEach(o => {
      const cls = o.name.startsWith('Avatar') ? 'portrait avatar-card-tall' : 'portrait headshot';
      row.appendChild(makeAssetCard(o, cls));
    });
    grid.appendChild(row);
  }

  // ── Any remaining assets ───────────────────────────────────────
  if (rest.length) {
    const label = document.createElement('div');
    label.className = 'gallery-section-label';
    label.textContent = 'Additional Assets';
    grid.appendChild(label);

    const row = document.createElement('div');
    row.className = 'gallery-section gallery-misc';
    rest.forEach(o => row.appendChild(makeAssetCard(o, '')));
    grid.appendChild(row);
  }
}

function makeAssetCard(output, cls) {
  const { name, url } = output;
  const card = document.createElement('div');
  card.className = `asset-card ${cls}`;
  card.innerHTML = `
    <div class="asset-img-wrap" onclick="openLightbox('${url}')">
      <img src="${url}" alt="${name}" loading="lazy">
      <div class="asset-overlay">
        <span class="asset-overlay-icon">⤢</span>
      </div>
    </div>
    <div class="asset-info">
      <span class="asset-name">${name}</span>
      <a class="asset-download" href="${url}" download="${name}.png" title="Download">↓ Download</a>
    </div>
  `;
  return card;
}

/* ── Approve → Drive (folder picker) ────────────────────────── */
$('approve-btn').addEventListener('click', () => openFolderPicker());

function parseDriveFolderId(input) {
  // Accept a full URL like https://drive.google.com/drive/folders/FOLDER_ID or just the raw ID
  const match = input.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  // Raw ID: alphanumeric + underscores/dashes, typically 28–44 chars
  if (/^[a-zA-Z0-9_-]{10,}$/.test(input.trim())) return input.trim();
  return null;
}

function openFolderPicker() {
  const modal = $('folder-picker-modal');
  const errEl = $('folder-picker-error');
  const confirmBtn = $('folder-picker-confirm');
  const folderUrlInput = $('folder-url-input');
  const newName = $('new-folder-name');

  // Reset state
  errEl.classList.add('hidden');
  confirmBtn.disabled = true;
  folderUrlInput.value = '';
  newName.value = '';
  modal.classList.remove('hidden');

  // Enable confirm when user pastes a valid URL/ID OR types a new name
  function checkReady() {
    const hasUrl = !!parseDriveFolderId(folderUrlInput.value);
    const hasNew = !!newName.value.trim();
    confirmBtn.disabled = !hasUrl && !hasNew;
  }
  folderUrlInput.oninput = checkReady;
  newName.oninput = checkReady;
}

async function runApprove(folderId, newFolderName) {
  const btn = $('approve-btn');
  const confirmBtn = $('folder-picker-confirm');
  setLoading(confirmBtn, true, 'Uploading…');

  const selected = state.personas.filter(p => state.selected.includes(p.id));

  try {
    const res = await fetch(`/api/approve/${state.jobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandName: state.brand.name,
        brand: state.brand,
        personas: selected,
        folderId: folderId || null,
        newFolderName: newFolderName || null,
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    $('folder-picker-modal').classList.add('hidden');
    $('drive-link').href = data.folderUrl;
    $('drive-link').textContent = data.folderName + ' →';
    $('drive-banner').classList.remove('hidden');
    btn.textContent = '✓ Sent to Drive';
  } catch (err) {
    const errEl = $('folder-picker-error');
    errEl.textContent = 'Upload failed: ' + err.message;
    errEl.classList.remove('hidden');
    setLoading(confirmBtn, false, '↑ Send to Drive');
  }
}

$('folder-picker-confirm').addEventListener('click', () => {
  const folderId = parseDriveFolderId($('folder-url-input').value);
  const newName = $('new-folder-name').value.trim();
  runApprove(folderId, newName);
});

$('folder-picker-close').addEventListener('click', () => $('folder-picker-modal').classList.add('hidden'));
$('folder-picker-cancel').addEventListener('click', () => $('folder-picker-modal').classList.add('hidden'));

/* ── View Assets (back from review steps) ────────────────────── */
document.querySelectorAll('.view-assets-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    showStep('output');
    const selected = state.personas.filter(p => state.selected.includes(p.id));
    buildOutputGallery(selected);
  });
});

$('review-inputs-btn').addEventListener('click', () => {
  const selected = state.personas.filter(p => state.selected.includes(p.id));
  renderStrategyCards(selected);
  showStep(3);
});

$('export-profile-btn').addEventListener('click', generateClientProfile);

function generateClientProfile() {
  const brand = state.brand;
  const personas = state.personas.filter(p => state.selected.includes(p.id));
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const colorSwatches = (brand.colors || []).map(c =>
    `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px">
      <span style="display:inline-block;width:18px;height:18px;background:${c};border-radius:3px;border:1px solid rgba(0,0,0,0.15);flex-shrink:0"></span>
      <span style="font-size:12px;font-family:monospace;color:#374151">${c}</span>
    </span>`
  ).join('');

  const personaSections = personas.map((persona, i) => {
    const strat = state.strategies[i]
      || state.strategies.find(s => s.personaName === persona.name)
      || {};
    const assets = state.outputs[persona.name] || [];

    const toArr = v => Array.isArray(v) ? v : (v || '').split('\n').map(s => s.trim()).filter(Boolean);
    const vpItems  = toArr(strat.valueProps);
    const btItems  = toArr(strat.buyingTriggers);
    const etItems  = toArr(strat.emotionalThemes);
    const ctaItems = toArr(strat.ctas);
    const msgItems = toArr(strat.sampleMessaging);
    const swItems  = toArr(strat.storyWorlds);

    const listHtml = items => items.map(v => `<li style="margin-bottom:4px">${v}</li>`).join('');

    const assetsHtml = assets.map(({ name, url }) => `
      <div style="break-inside:avoid">
        <img src="${window.location.origin}${url}" alt="${name}"
          style="width:100%;border-radius:6px;border:1px solid #e5e7eb;display:block">
        <div style="font-size:11px;color:#6b7280;margin-top:4px;text-align:center">${name}</div>
      </div>`).join('');

    const sectionHead = (label) =>
      `<h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#1e3a8a;margin:0 0 10px;padding-bottom:6px;border-bottom:2px solid #dbeafe">${label}</h3>`;

    return `
      <div style="page-break-before:always;margin-bottom:48px">
        <div style="background:#1e3a8a;color:#fff;padding:16px 24px;border-radius:8px;margin-bottom:24px">
          <h2 style="margin:0;font-size:22px;font-weight:700">${persona.name}</h2>
          <p style="margin:4px 0 0;opacity:0.75;font-size:14px">
            ${[persona.demographics?.ageRange, persona.demographics?.gender, persona.occupation, persona.demographics?.income].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:28px">
          <div>
            ${sectionHead('About')}
            <p style="font-size:14px;line-height:1.7;color:#374151;margin:0">${persona.description || ''}</p>
          </div>
          <div>
            ${sectionHead('Values & Motivations')}
            ${persona.values?.length ? `<p style="font-size:13px;color:#374151;margin:0 0 6px">${persona.values.join(' · ')}</p>` : ''}
            <p style="font-size:14px;color:#374151;margin:0;line-height:1.6">${persona.motivations || ''}</p>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:28px">
          ${vpItems.length ? `<div>${sectionHead('Value Props')}<ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.8;color:#374151">${listHtml(vpItems)}</ul></div>` : ''}
          ${btItems.length ? `<div>${sectionHead('Buying Triggers')}<ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.8;color:#374151">${listHtml(btItems)}</ul></div>` : ''}
        </div>

        <!-- Creative Strategy -->
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px 24px;margin-bottom:28px">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid #dbeafe">
            <span style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#1e3a8a;background:#dbeafe;padding:4px 12px;border-radius:12px">Creative Strategy</span>
          </div>

          ${strat.creativeDirection ? `
          <div style="margin-bottom:20px">
            ${sectionHead('Creative Direction')}
            <p style="font-size:14px;line-height:1.7;color:#374151;font-style:italic;margin:0;background:#eff6ff;padding:12px 16px;border-radius:6px;border-left:3px solid #1e3a8a">${strat.creativeDirection}</p>
          </div>` : ''}

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
            ${etItems.length ? `<div>${sectionHead('Emotional Themes')}<ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.8;color:#374151">${listHtml(etItems)}</ul></div>` : ''}
            ${ctaItems.length ? `<div>${sectionHead('CTAs')}<ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.8;color:#374151">${listHtml(ctaItems)}</ul></div>` : ''}
          </div>

          ${msgItems.length ? `
          <div style="margin-bottom:20px">
            ${sectionHead('Sample Messaging')}
            <ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.8;color:#374151">${listHtml(msgItems)}</ul>
          </div>` : ''}

          ${swItems.length ? `
          <div>
            ${sectionHead('Potential Story Worlds')}
            <ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.8;color:#374151">${listHtml(swItems)}</ul>
          </div>` : ''}
        </div>

        ${assets.length ? `
        <div>
          ${sectionHead('Creative Assets')}
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">${assetsHtml}</div>
        </div>` : ''}
      </div>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${brand.name || 'Brand'} — Client Profile</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#fff;color:#111827}
    .page{max-width:900px;margin:0 auto;padding:48px 40px}
    ul{margin:0}
    @media print{
      .page{padding:20px}
      .no-print{display:none}
    }
  </style>
</head>
<body>
<div class="page">

  <div class="no-print" style="background:#1e3a8a;color:#fff;padding:10px 16px;border-radius:6px;margin-bottom:24px;display:flex;align-items:center;justify-content:space-between;font-size:13px">
    <span>Client Profile — ${brand.name || 'Brand'}</span>
    <button onclick="window.print()" style="background:#fff;color:#1e3a8a;border:none;padding:6px 14px;border-radius:4px;font-weight:600;cursor:pointer;font-size:13px">⬇ Save as PDF</button>
  </div>

  <!-- Cover -->
  <div style="margin-bottom:48px;padding-bottom:32px;border-bottom:3px solid #1e3a8a">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px">
      <div>
        <p style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#6b7280;margin-bottom:6px">Client Profile</p>
        <h1 style="font-size:36px;font-weight:800;color:#111827;margin-bottom:6px">${brand.name || 'Brand'}</h1>
        ${brand.tagline ? `<p style="font-size:16px;color:#6b7280;font-style:italic">${brand.tagline}</p>` : ''}
      </div>
      <div style="text-align:right">
        <p style="font-size:11px;color:#9ca3af;margin-bottom:2px">Prepared by</p>
        <p style="font-size:14px;font-weight:600;color:#374151;margin-bottom:2px">Agility Performance Creative</p>
        <p style="font-size:12px;color:#9ca3af">${date}</p>
      </div>
    </div>
  </div>

  <!-- Brand Intelligence -->
  <div style="margin-bottom:48px">
    <h2 style="font-size:20px;font-weight:700;margin-bottom:20px;padding-bottom:10px;border-bottom:2px solid #e5e7eb">Brand Intelligence</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      ${brand.positioning ? `<div style="grid-column:span 2">
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Positioning</h3>
        <p style="font-size:14px;line-height:1.7;color:#374151">${brand.positioning}</p>
      </div>` : ''}
      ${brand.valueProposition ? `<div style="grid-column:span 2">
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Value Proposition</h3>
        <p style="font-size:14px;line-height:1.7;color:#374151">${brand.valueProposition}</p>
      </div>` : ''}
      ${brand.productOffering ? `<div>
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Product Offering</h3>
        <p style="font-size:14px;line-height:1.6;color:#374151">${brand.productOffering}</p>
      </div>` : ''}
      ${brand.targetAudience ? `<div>
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Target Audience</h3>
        <p style="font-size:14px;line-height:1.6;color:#374151">${brand.targetAudience}</p>
      </div>` : ''}
      ${brand.brandVoice ? `<div>
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Brand Voice</h3>
        <p style="font-size:14px;color:#374151">${brand.brandVoice}</p>
      </div>` : ''}
      ${brand.tagline ? `<div>
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Tagline</h3>
        <p style="font-size:14px;color:#374151;font-style:italic">${brand.tagline}</p>
      </div>` : ''}
      ${brand.competitiveSet?.length ? `<div style="grid-column:span 2">
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Competitive Set</h3>
        <p style="font-size:14px;color:#374151">${brand.competitiveSet.join(' · ')}</p>
      </div>` : ''}
      ${brand.creativeThemes?.length ? `<div style="grid-column:span 2">
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:6px">Creative Themes</h3>
        <p style="font-size:14px;color:#374151">${brand.creativeThemes.join(' · ')}</p>
      </div>` : ''}
      ${brand.colors?.length ? `<div style="grid-column:span 2">
        <h3 style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;margin-bottom:8px">Brand Colors</h3>
        <div>${colorSwatches}</div>
      </div>` : ''}
    </div>
  </div>

  <!-- Personas + Strategy + Assets -->
  ${personaSections}

</div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  window.open(URL.createObjectURL(blob), '_blank');
}

/* ── New Proposal ────────────────────────────────────────────── */
$('new-proposal-btn').addEventListener('click', () => {
  Object.assign(state, {
    step: 1, maxStep: 1, brand: {}, personas: [], selected: [], strategies: [],
    productFile: null, jobId: null, outputs: {}, activeTab: null,
  });
  // Reset form fields
  $('brand-name').value = '';
  $('brand-website').value = '';
  $('brand-results').classList.add('hidden');
  $('persona-gen-card').classList.remove('hidden');
  $('personas-list').classList.add('hidden');
  $('to-step-3').classList.add('hidden');
  $('strategy-columns').innerHTML = '';
  document.querySelectorAll('.view-assets-btn').forEach(btn => btn.classList.add('hidden'));
  $('strategy-gen-card').classList.remove('hidden');
  $('upload-preview').classList.add('hidden');
  $('generate-assets-btn').disabled = true;
  $('drive-banner').classList.add('hidden');
  $('approve-btn').textContent = '↑ Approve & Send to Drive';
  $('approve-btn').disabled = false;
  showStep(1);
});

/* ── Lightbox ────────────────────────────────────────────────── */
window.openLightbox = function(src) {
  $('lightbox-img').src = src;
  $('lightbox-download').href = src;
  $('lightbox').classList.remove('hidden');
};

window.closeLightbox = function() {
  $('lightbox').classList.add('hidden');
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeLightbox();
    $('folder-picker-modal')?.classList.add('hidden');
  }
});

/* ── Brand Profiles Dropdown ─────────────────────────────────── */
let savedProfiles = [];

async function loadSavedProfiles() {
  try {
    const res = await fetch('/api/brand-profiles');
    savedProfiles = await res.json();
    if (!savedProfiles.length) return;

    const select = $('brand-profile-select');
    savedProfiles.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.name;
      opt.textContent = p.name;
      select.appendChild(opt);
    });
    $('saved-profiles-section').classList.remove('hidden');
  } catch {
    // vault not accessible or no profiles yet — silently skip
  }
}

$('load-profile-btn').addEventListener('click', () => {
  const name = $('brand-profile-select').value;
  if (!name) return;
  const profile = savedProfiles.find(p => p.name === name);
  if (!profile) return;

  // Pre-fill all brand fields
  $('brand-name').value    = profile.name || '';
  $('brand-website').value = profile.website || '';
  $('b-positioning').value = profile.positioning || '';
  $('b-value-prop').value  = profile.valueProposition || '';
  $('b-product').value     = profile.productOffering || '';
  $('b-audience').value    = profile.targetAudience || '';
  $('b-voice').value       = profile.brandVoice || '';
  $('b-tagline').value     = profile.tagline || '';
  $('b-competitive').value = Array.isArray(profile.competitiveSet) ? profile.competitiveSet.join(', ') : '';
  $('b-themes').value      = Array.isArray(profile.creativeThemes)  ? profile.creativeThemes.join(', ')  : '';

  if (profile.colors?.length) buildColorInputs(profile.colors, 'brand-colors-grid');

  state.brand = {
    name:             profile.name,
    website:          profile.website || '',
    positioning:      profile.positioning || '',
    valueProposition: profile.valueProposition || '',
    productOffering:  profile.productOffering || '',
    targetAudience:   profile.targetAudience || '',
    brandVoice:       profile.brandVoice || '',
    tagline:          profile.tagline || '',
    competitiveSet:   profile.competitiveSet || [],
    creativeThemes:   profile.creativeThemes || [],
    colors:           profile.colors || [],
  };

  $('brand-results').classList.remove('hidden');
});

// Load profiles when the page is ready
loadSavedProfiles();
