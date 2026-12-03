'use strict';

// Both offline entry pages use the same controls and results workspace.
document.querySelector('.curve-workspace').innerHTML = `
    <aside aria-label="Experiment settings">
        <section class="panel selected-fit" id="selected-fit" aria-labelledby="selected-name" hidden>
          <h3 id="selected-name">Observations</h3>
          <div class="score-grid">
            <div><h4>Training MSE</h4><output id="training-score">—</output><small id="training-count"></small></div>
            <div><h4>Test MSE</h4><output id="test-score">Hidden</output><small id="test-count"></small>
              <button id="reveal" type="button" aria-pressed="false" hidden>Reveal test</button></div>
            <div><h4 id="truth-heading">Source MSE</h4><output id="truth-score">Hidden</output><small id="truth-count"></small>
              <button id="reveal-source" type="button" aria-pressed="false" hidden>Reveal source</button></div>
          </div>
        <p id="message" class="status" role="status"></p>
        <p id="split-problem" class="status" role="status" hidden></p>
      </section>
      <details class="panel workflow-step" name="workflow" id="source-panel">
        <summary id="source-heading"><strong>Source:</strong> <span id="source-summary">Sine (5 components)</span></summary>
        <div id="source-form-mount"></div>
      </details>
      <details class="panel workflow-step" name="workflow" id="measurement-panel" hidden>
        <summary><strong>Data:</strong> <span id="measurement-summary">Gaussian (σ = 0.2)</span></summary>
        <form id="experiment" aria-label="Data settings">
          <div class="paired">
            <label>Y noise
              <select name="noise"><option value="gaussian">Gaussian</option><option value="uniform">Uniform</option><option value="exponential">Symmetric exponential</option><option value="cauchy">Cauchy</option><option value="none">None</option></select>
            </label>
            <label><span id="scale-label">Std. dev.</span><input data-step-label="Noise scale" name="scale" type="number" min="0" max="10" step="any" value="0.2" required></label>
          </div>
          <label>Observations<input name="count" type="number" min="4" max="5000" value="100" required></label>
          <label>Fixed seed (optional)<input name="seed" type="number" min="0" max="999999" step="1" placeholder="Blank for a fresh draw"></label>
          <p id="seed-display" class="field-hint" aria-live="polite">Each draw uses a new random seed.</p>
          <p id="generation-error" class="status error" role="alert" hidden></p>
          <p id="pending-settings" class="status pending" role="status" hidden></p>
        </form>
      </details>
      <details class="panel workflow-step" name="workflow" id="missing-panel" hidden>
        <summary><strong>Missing data:</strong> <span id="missing-summary">One large center gap (10%)</span></summary>
        <label>Missing pattern
          <select id="missing-pattern">
            <option value="none">None</option><option value="edges">Both edges</option>
            <option value="center" selected>One large center gap</option><option value="three">Three medium gaps</option>
            <option value="ten">10 small gaps</option>
          </select>
        </label>
        <label>Total percentage of measured readings to hide<input id="missing-percentage" type="number" value="10" min="0" max="100" step="any" required></label>
        <p id="missing-count" class="status" role="status"></p>
        <p id="gap-info" class="field-hint" hidden></p>
        <p class="field-hint">Switch patterns on the same readings. The percentage is rounded to a whole reading. Choose None to restore the sample.</p>
      </details>
      <details class="panel workflow-step" name="workflow" id="split-panel" hidden>
        <summary><strong>Training–test split:</strong> <span id="split-summary">Random (30%)</span></summary>
        <form id="splitting" aria-label="Split the measurements">
          <label>Split method
            <select name="split"><option value="random">Random split</option><option value="region">Select an x-region</option>
              <option value="three">Hold out three x-regions</option><option value="ten">Hold out ten x-regions</option></select>
          </label>
          <label id="fraction-field">Test percentage of available readings<input name="fraction" type="number" min="1" max="99" step="any" value="30" required></label>
          <label id="split-seed-field">Fixed seed (optional)<input name="splitSeed" type="number" min="0" max="999999" step="1" placeholder="Blank to reshuffle"></label>
          <fieldset id="region-fields" hidden disabled>
            <legend>Test region</legend>
            <p class="field-hint">Drag across the plot or enter the two ends of the interval.</p>
            <div class="paired">
              <label>From x<input name="from" type="number" min="-1" max="1" step="any" value="-0.25" required></label>
              <label>To x<input name="to" type="number" min="-1" max="1" step="any" value="0.25" required></label>
            </div>
          </fieldset>
          <output id="region-share" class="region-share" aria-live="polite"></output>
        </form>
        <form id="region-sizing" hidden aria-label="Size the test region">
          <div class="paired target-share">
            <label>Target (%)<input type="number" name="percentage" value="25" min="0.01" max="100" step="any" required></label>
            <label>Share of<select name="basis"><option value="readings">Available readings</option><option value="width">X range</option></select></label>
          </div>
          <button type="submit">Set region size</button>
        </form>
        <p id="split-draft" class="status pending" role="status" hidden></p>
        <p id="split-generation-note" class="field-hint"></p>
        <p id="split-lesson" class="field-hint">Compare random and regional holdouts on the same measurements.</p>
        <details>
          <summary>What is cross-validation?</summary>
          <p class="field-hint">This exercise uses one holdout. If its error helps you choose a model, those readings serve as a validation set.</p>
          <p class="field-hint">In five-fold cross-validation, divide the training readings into five groups. Fit each candidate on four groups and predict the fifth. Give every group a turn, then compare the candidates’ average validation MSE. Reserve a separate test set for the final model.</p>
          <a href="five-fold.html" target="_blank" rel="noopener">Open the five-fold Jupyter exercise</a>
          ${document.body.dataset.exercise === 'missing' ? '<p class="field-hint">For gap filling, holding out a different contiguous x-region in each round tests how well a model spans missing stretches.</p>' : ''}
        </details>
      </details>
      <details class="panel workflow-step" name="workflow" id="model-panel" hidden>
        <summary><strong>Model:</strong> <span id="model-summary">Polynomial (20)</span></summary>
        <form id="fitting" aria-label="Fit a model">
          <button id="fit-sweep" data-panel-action class="primary" type="submit">Compare models 0–20</button>
          <button id="stop" type="button" hidden>Cancel fit</button>
          <label>Model family
            <select name="family"><option value="polynomial">Polynomial</option><option value="spline">Natural cubic spline</option><option value="trigonometric">Trigonometric regression</option><option value="tree">Regression tree</option><option value="interpolation">Linear interpolation</option></select>
          </label>
          <p id="spline-note" class="status" hidden>Boundary knots at the training extremes. Straight-line extrapolation beyond them.</p>
          <label id="period-field" hidden>Period<input name="period" type="number" min="0.05" max="20" step="any" value="2" required disabled></label>
          <div id="interpolation-fields" hidden>
            <label><span id="smoothing-label">Smoothing</span><select name="smoothing" aria-labelledby="smoothing-label"><option value="none">None</option><option value="box">Box</option><option value="gaussian">Gaussian</option></select></label>
            <div id="window-fields" hidden>
              <label><span id="order-label">Order</span><select name="order" aria-labelledby="order-label"><option value="before">Smooth then interpolate</option><option value="after">Interpolate then smooth</option></select></label>
              <label><span id="width-label">Maximum box width (x units)</span><input data-step-label="Smoothing width" name="width" type="number" value="0.2" min="0" step="any" required disabled></label>
              <p class="field-hint">Compare width zero with ten equally spaced widths through the maximum. The x interval runs from −1 to 1.</p>
            </div>
            <p class="field-hint">Joins consecutive training readings. Predictions stop at the first and last training x.</p>
          </div>
          <label id="complexity-field"><span id="complexity-label">Maximum degree</span><input name="degree" type="number" min="0" max="100" value="20" required aria-describedby="complexity-limit"></label>
          <p id="complexity-limit" class="status" hidden></p>
          <label class="inline-choice"><input type="checkbox" name="ignoreOutliers"> Ignore outliers</label>
          <label id="outlier-percent-field" hidden>Training readings to ignore (%)<input name="outlierPercent" type="number" min="0" max="100" step="any" value="5" required disabled></label>
          <p id="outlier-hint" class="field-hint" hidden></p>
        </form>
      </details>
      <div class="settings-files" role="group" aria-label="Settings files and notebook experiment">
        <button id="export-settings" type="button" title="Save the applied experiment as JSON">Export settings</button>
        <button id="import-settings" type="button">Import settings</button>
        <button id="export-notebook" type="button" title="Download a Jupyter notebook (.ipynb) with the applied settings">Export Python notebook</button>
        <input id="settings-file" type="file" accept=".json,application/json" hidden>
        <div>
          <button type="button" id="open-example" aria-describedby="example-note">Load notebook experiment</button>
          <p id="example-note" class="field-hint">Replaces this experiment with the Python notebook’s 80 readings and fits polynomial degrees 0–12.</p>
        </div>
        <p id="file-status" class="status" role="status" hidden></p>
      </div>
    </aside>
    <section id="source-stage" class="panel plot-panel source-preview" aria-labelledby="preview-title">
      <div class="panel-title">
        <div class="plot-heading"><h2 id="preview-title">Source preview</h2><span class="source-name" id="preview-name"></span></div>
      </div>
      <p id="exercise-goal" class="field-hint"></p>
      <p id="source-equation" class="source-equation"></p>
      <p id="series-axis-note" class="field-hint" hidden>The x axis runs from the first update (−1) to the last (+1). Between updates, the viewer joins the values with straight lines.</p>
      <p id="event-window-note" class="field-hint" hidden></p>
      <canvas id="source-plot" role="img" aria-label="Clean source on the interval from minus one to one"></canvas>
      <dl id="source-values" class="source-values">
        <div><dt>f(−1)</dt><dd></dd></div><div><dt>f(0)</dt><dd></dd></div><div><dt>f(1)</dt><dd></dd></div>
      </dl>
    </section>
    <section id="experiment-stage" class="results" aria-label="Experiment results" hidden>
      <section class="panel plot-panel">
        <div class="panel-title">
          <h2 id="data-title">Observations and fit</h2>
          <div class="plot-controls">
            <label id="full-fit-field" class="scale-choice" hidden><input id="full-fit" type="checkbox"> Include full fit in y range</label>
            <button type="button" id="compress-outliers" aria-pressed="false" title="Place the 10% of visible readings furthest from their median y at the plot border" hidden>Compress outliers</button>
          </div>
        </div>
        <div class="legend" aria-label="Plot legend">
          <span class="source-key" id="source-key">Clean source</span><span class="measured-key" id="measured-key" hidden>Measured</span><span class="train-key" id="train-key" hidden>Training</span><span class="fit-key">Fit <span id="fit-degree"></span></span><span class="test-key" id="test-key" hidden>Test</span><span class="rug-key" id="rug-key" hidden>Test x positions</span><span class="band-key" id="band-key" hidden>Test region</span><span class="draft-key" id="draft-key" hidden>Proposed test region</span><span id="compressed-key" class="compressed-key" hidden>Compressed outliers</span><span id="excluded-key" class="excluded-key" hidden>Ignored in fit</span><span class="gap-key" id="gap-key" hidden>Masked interval</span>
        </div>
        <canvas id="data-plot" role="img" aria-label="Observation plot"></canvas>
      </section>
      <section class="panel plot-panel" id="error-panel">
        <div class="panel-title">
          <h2 id="error-heading">Error by model complexity</h2>
          <div class="axis-controls"><label>Y-axis zoom<select id="error-zoom" title="Zoom around the first model’s training MSE. The percentage counts the scores farthest from that value on the displayed scale."><option value="0">Full range</option><option value="10">Trim outer 10%</option><option value="20">Trim outer 20%</option><option value="50">Trim outer 50%</option></select></label>
            <label class="scale-choice" title="Average each interior score with its two neighbours. Dots and rankings show the individual models."><input id="smooth-errors" type="checkbox"> Smooth lines (3 models)</label>
            <label class="scale-choice"><input id="log-scale" type="checkbox" checked> Log MSE</label></div>
        </div>
        <div class="legend">
          <span class="train-line">Training MSE</span><span class="test-line" id="test-line" hidden>Test MSE</span><span class="gap-source-key" id="gap-line" hidden>Source MSE in gaps</span>
          <span id="start-key" class="start-key" title="Training error of the first model in the sweep" hidden>Starting MSE</span>
          <span class="chart-ranks" id="rank-note" hidden></span>
        </div>
        <canvas id="error-plot" role="img" aria-describedby="zoom-note" aria-label="Mean squared error against fitted parameter count"></canvas>
        <p class="sr-only" id="zoom-note" hidden></p>
        <p id="no-fits" class="status" hidden>Compare models, then select a point or a table row to inspect one fit.</p>
        <details>
          <summary>Error table and fit selection</summary>
          <div class="table-wrap">
            <table>
              <thead><tr><th id="complexity-column" scope="col">Degree</th><th id="parameters-column" scope="col">Parameters</th><th scope="col">Training MSE</th><th scope="col">Test MSE</th><th id="gap-column" scope="col" hidden>Source MSE in gaps</th></tr></thead>
              <tbody id="scores"></tbody>
            </table>
          </div>
        </details>
      </section>
      <section id="split-comparison" class="panel" hidden>
        <h2>Same model, different splits</h2>
        <p id="split-model" class="field-hint"></p>
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">Split</th><th scope="col">Training / test</th><th scope="col">Median x distance to nearest training point</th><th scope="col">Training MSE</th><th scope="col">Test MSE</th></tr></thead>
            <tbody id="split-scores"></tbody>
          </table>
        </div>
      </section>
      <section id="comparison" class="panel" hidden>
        <h2>Selected fits on the same split</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">Family</th><th scope="col">Training MSE</th><th scope="col">Test MSE</th><th id="family-gap-column" scope="col" hidden>Source MSE in gaps</th></tr></thead>
            <tbody id="comparison-scores"></tbody>
          </table>
        </div>
      </section>
    </section>
`;
