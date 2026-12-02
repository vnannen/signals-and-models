'use strict';

function panelEdits(panel, apply, discard, generate = apply) {
  let edited = false;
  const row = document.createElement('div');
  row.className = 'edit-actions';
  row.hidden = true;
  const make = (label, action, existing) => {
    const button = existing || document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', action);
    row.append(button);
    return button;
  };
  const discardButton = make('Discard changes', discard);
  const commit = make('Apply changes', event => {
    event.preventDefault();
    if (edited) apply();
    else generate();
  }, panel.querySelector('button[data-panel-action]'));
  const form = panel.querySelector(':scope > form');
  if (form && !form.querySelector('button[type="submit"]')) {
    // Enter in a numeric field invokes the same action as the button above the form.
    commit.type = 'submit';
    commit.setAttribute('form', form.id);
  }
  commit.className = 'primary';
  const heading = panel.querySelector(':scope > summary, :scope > h2');
  heading.after(row);
  const state = document.createElement('span');
  state.className = 'sr-only';
  heading.append(state);
  return (dirty, valid = true, primaryLabel = '') => {
    edited = dirty;
    panel.classList.toggle('has-edits', dirty);
    row.hidden = !dirty && !primaryLabel;
    discardButton.hidden = !dirty;
    commit.textContent = primaryLabel || 'Apply changes';
    commit.disabled = row.hidden || !valid;
    state.textContent = dirty ? ' · Unapplied changes' : '';
  };
}

function generateLabel(subject, seedField) {
  return seedField.value === '' ? 'Generate new ' + subject : 'Generate ' + subject + ' (fixed seed)';
}

// Preserve the text of incomplete numeric entries as well as select choices.
function fieldValues(fields) {
  return Object.fromEntries(Array.from(fields, field => [field.name || field.id, field.type === 'checkbox' ? field.checked : field.value]));
}

function restoreFields(fields, values) {
  for (const field of fields) {
    const key = field.name || field.id;
    if (!Object.hasOwn(values, key)) continue;
    if (field.type === 'checkbox') field.checked = values[key];
    else field.value = values[key];
  }
}
