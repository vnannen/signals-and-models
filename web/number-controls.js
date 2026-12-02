'use strict';

// Keep arbitrary typed decimals valid. Arrows land on the next grid point in their direction.
function nudgeNumber(input, direction) {
  if (input.matches(':disabled') || input.readOnly) return;
  const step = Number(input.dataset.increment);
  const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0;
  const quotient = value / step;
  const nearest = Math.round(quotient);
  const gridValue = index => Number((index * step).toPrecision(15));
  const index = (gridValue(nearest) - value) * direction > 0 ? nearest : nearest + direction;
  let next = gridValue(index);
  // For a large coefficient, a single grid step can be smaller than one representable change.
  if ((next - value) * direction <= 0) next = value + direction * Math.max(step, Math.abs(value) * Number.EPSILON);
  const min = input.min === '' ? -Infinity : Number(input.min);
  const max = input.max === '' ? Infinity : Number(input.max);
  input.value = Math.max(min, Math.min(max, next));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function addNumberSteppers(input) {
  input.dataset.increment ||= '0.1';
  const label = input.parentElement.closest('label');
  let container = input.parentElement;
  if (label) {
    container = document.createElement('div');
    label.replaceWith(container);
    container.append(label);
  }
  container.classList.add('stepped-field');
  input.classList.add('stepped-number');
  const name = input.dataset.stepLabel || input.getAttribute('aria-label') || label.textContent.trim();
  input.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    nudgeNumber(input, event.key === 'ArrowUp' ? 1 : -1);
  });
  const controls = document.createElement('span');
  controls.className = 'number-buttons';
  for (const [direction, verb] of [[1, 'Increase'], [-1, 'Decrease']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = direction > 0 ? 'number-up' : 'number-down';
    button.setAttribute('aria-label', verb + ' ' + name);
    button.title = verb + ' (step ' + input.dataset.increment + ')';
    button.addEventListener('click', () => nudgeNumber(input, direction));
    controls.append(button);
  }
  container.append(controls);
}

function enableDecimalSteppers(root) {
  root.querySelectorAll('input[type="number"][step="any"]:not(.stepped-number)').forEach(addNumberSteppers);
}

document.addEventListener('DOMContentLoaded', () => enableDecimalSteppers(document));
