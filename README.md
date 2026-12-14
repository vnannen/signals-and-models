# Signals & Models

[**Open the student viewer**](https://vnannen.github.io/signals-and-models/)

## Purpose

After feature engineering, the modeling question is which candidate will predict new observations most accurately. Students compare polynomial degrees on the same training and test samples and use both errors to explain their conclusions.

Signals & Models is the 2026 browser edition of Volker Nannen’s *Statistical Data Viewer*. The original C++ sources date back to 2002. The master’s thesis, *The Paradox of Overfitting*, appeared in April 2003. Students first fit a curve to noisy measurements, then use the same methods to reconstruct a signal where readings are missing. [Thesis](https://volker.nannen.com/pdf/the_paradox_of_overfitting.pdf) · [Development roadmap](ROADMAP.md)

## Classroom exercise

In the viewer, choose **Load notebook experiment** and predict whether degree 7 or 12 will have the lower test error. Choose **Reveal test**. Open **Worked example in Python** to see how each step works, then **Download the editable notebook** to reproduce it in Jupyter. The final cells generate 50 fresh datasets under the same conditions and count how often each degree wins. Ask students which finding survives repetition. [Browser worksheet](https://vnannen.github.io/signals-and-models/worked-notebook.html) · [Student notebook](web/one-sample-many-samples.ipynb)

The notebook needs NumPy, pandas and Matplotlib. The browser worksheet contains code, figures and results and opens offline. To prepare a fresh kit from a checkout with Jupyter, nbconvert and the three teaching libraries installed, run `python3 classroom/build_kit.py`. The output is `dist/signals-and-models-classroom.zip`. After editing the notebook, add `--refresh-preview` to update the checked-in worksheet. Run `python3 tests/check_classroom_notebook.py` with Node available to compare Python's measurements, splits and scores with the viewer.

### Bias and variance

Open [Model selection](index.html) and choose **Bias and variance** beside **Worked example in Python**. Start with one fit. If we measured the same signal again, which curve would change more?

1. Choose **10 fits**, then **50 fits**. Each new sample has 80 readings. Both degrees use the same 56 training readings in each sample. In cross-validation we keep one dataset and change its split.
2. Choose **Show mean fit** and **Reveal source**. Click **Trough** to compare the two means with the signal at x = −0.25. Which degree has the larger estimated bias?
3. Click **Right edge** to compare the standard deviations at x = 0.95. Which degree varies more across samples? Click either plot or move the slider to inspect another location.
4. Change either degree or return to **1 fit**. The first draw stays the same. **Back to experiment** or Escape returns to your own data, fit and unfinished edits.

The notebook compares how often degrees 7 and 12 win. This exercise starts with degrees 3 and 12 to make the missed trough and the variation near the edges easier to see. [Reference results and screenshot](docs/validation/viewer-iterations.md#compare-bias-and-variance-on-fresh-samples)

### Take your own experiment into Python

Open **Model selection** or **Gap filling**, scroll to the bottom of the left sidebar, and choose **Export Python notebook**. Your browser downloads a Jupyter notebook (`.ipynb`) with the settings you last applied. Click a degree in the error table before exporting to study that fit. You can also export before comparing models. The notebook then selects the highest degree the training sample supports, up to your chosen maximum. [Open Model selection](https://vnannen.github.io/signals-and-models/) · [Open Gap filling](https://vnannen.github.io/signals-and-models/missing-data.html)

Open the downloaded `.ipynb` in Jupyter. Run the first code cell to check the packages in the active kernel. If packages are missing, the message gives a `%pip install` command to run in a new cell. Restart the kernel after installing them and run all cells. The settings cell contains your source parameters, measurement seed, split and model choices. Pause before revealing the test scores and predict which degree will do best. The last cell compares two degrees on ten fresh datasets. Edit `comparison_degree` or `repeat_draws` in the settings cell to try another comparison.

This version exports sine, step and polynomial sources fitted with polynomials. It replays all five noise choices, all gap and holdout patterns, and training-only outlier exclusion. Python’s arbitrary-precision integers handle the highest polynomial degrees. The notebook runs independently of the viewer after download. [Browser and Python comparison](tests/check_exported_notebook.py)

For a hands-on introduction, open **Training–test split**, expand **What is cross-validation?**, and choose **Open the five-fold Jupyter exercise**. Its worksheet opens in a new tab. Choose **Download the editable notebook** to work in Jupyter. Start with one validation group, then compare the average errors over all five. At fixed source and measurement seed 23, try Gaussian noise of 0.2 and 0.5. Keep the 30 randomly held-out readings aside until you have selected the degree. [Five-fold notebook](classroom/five-fold-model-selection.ipynb)

### Replay a shared fit

Extract the classroom ZIP, open `index.html` in Chrome and choose **Import settings** at the bottom of the sidebar. Open `classroom/cauchy-curve.json`. Everyone starts with the same 100 noisy readings, a degree-7 polynomial and both answers hidden. [Example settings](classroom/cauchy-curve.json)

1. Predict what **Show outliers** will do to the training error. Toggle it, then reveal the test readings and the source. Which reading explains the scale of the observation plot? [Compare the plot before and after the reveal](docs/validation/viewer-iterations.md#reveal-test-readings-and-the-source-on-the-same-axes)
2. In **Model**, clear **Ignore outliers**, choose **Apply changes** and reselect degree 7 in the error table. Compare the two fits on the same 30 test readings and the same clean curve.
3. **Export settings** for a partner to reopen. Then leave the fixed seed in **Data** blank and choose **Generate new data** and repeat the two fits on a fresh draw. Which finding carries over? [Results for the shared draw](docs/validation/viewer-iterations.md#compare-a-filtered-fit-and-replay-its-settings)

## Open the viewer

To use the browser edition, open `index.html` in Chrome with `missing-data.html`, `source-separation.html`, `forecast.html`, `worked-notebook.html`, `five-fold.html` and the `web` folder beside it. The classroom ZIP includes the example settings and an illustrated sheet for choosing stories. [Story selection sheet](classroom/story-selection.docx)

For an offline copy from GitHub, choose **Code → Download ZIP**, extract the folder and open its `index.html`. To publish the same files with GitHub Pages, choose **Deploy from a branch**, branch `main` and folder `/(root)`. The root `.nojekyll` file enables direct static serving. [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

On an Apple Silicon Mac, unzip `signals-and-models-macOS-arm64.zip` and double-click **Signals & Models**. The desktop ZIP is a local development build. [Build the desktop app](#build-the-desktop-app)

1. Open **Model selection**. The five-frequency source has already produced 100 noisy readings. **Measurements in this split** shows 70 training and 30 test readings. Click **Compare models 0–20** for a first result.
2. Open **Source** to change the family or complexity. The sine, polynomial and step presets start at five frequencies, degree five and five jumps. A draft previews the signal. **Apply changes** measures it and reapplies the split. **Generate new source** draws new parameters or a new realization of that family. The measurement seed stays the same when you change only the source.
3. In **Data**, change the noise or count and choose **Apply changes**. **Generate new data** takes a fresh sample of the same source. The optional fixed seed repeats a draw, including seed 0. The button then reads **Generate data (fixed seed)**. On **Gap filling**, the opening 10% center gap leaves 90 readings. Change the gap pattern on the same sample and choose **Apply changes**. Hatching marks the missing intervals.
4. In **Training–test split**, choose random readings or hold out one, three or ten x-regions. For a single region, drag on the plot or enter its ends. To select a share such as 35%, choose **Available readings** or **X range** and click **Set region size**. **Apply changes** uses the edited settings. **Generate new split** reshuffles a random holdout on the same measurements. A fixed split seed repeats the assignment. With a regional holdout, edit the boundaries or percentage and choose **Apply changes**.
5. In **Model**, change the family or the largest complexity to try. **Apply changes** fits the edited range on the training readings. **Discard changes** restores the last applied settings and their results. Click a point or a table row to inspect that model. The sidebar panel above **Source** shows its scores and counts.
6. **Reveal test** shows the held-out readings and, after fitting, their prediction error. **Hide test** hides both. **Reveal source** overlays the complete clean curve. On **Model selection**, Source MSE evaluates 600 positions across the whole interval. On **Gap filling**, Source MSE in gaps evaluates 600 positions in the masked regions. Each reveal marks the five lowest scores for its target in the graph and table. Exact ties follow the order of the sweep.

The observation plot starts with room for the clean source and all available training and test readings. **Reveal test** and **Reveal source** keep the same axes. **Compress outliers** ranks all available readings by distance from their median y and pins the furthest 10% to the border at their original x. Held-out markers appear when you reveal the test set. **Show outliers** puts them back. Red line segments on the frame show where the fitted curve leaves the view. **Include full fit in y range** shows its full height.

To change the fit, enable **Ignore outliers** in **Model** and compare again. The initial setting is 5% of the training readings. The percentage rounds to the nearest whole reading and ties follow the split’s reading order. Training MSE uses the retained readings. The test set and clean-source evaluation positions stay fixed.

**Smooth lines (3 models)** averages each interior MSE with its two neighbours before applying the plot scale. Dots, rank badges, the selected model and the table use each model’s measured score. Endpoints keep their measured values. Switch the option off to see the raw lines again.

**Y-axis zoom** orders visible scores by their distance from the first model’s training MSE. The distance is measured in MSE units or in log units, according to **Log MSE**. **Trim outer 10%**, **20%** and **50%** zoom in on the scores nearest that starting value. Scores tied at the cutoff stay visible. The dashed line marks the starting MSE. Arrows mark scores above or below the view. **Full range** fits the visible scores to the chart.

**Export settings** at the bottom of the sidebar saves a versioned JSON file. It records the exercise, source parameters, measurement seed and noise, mask, training–test split, applied model settings, selection and plot controls. **Import settings** on either curve tab opens the matching lesson and recreates the experiment offline. Apply pending edits before exporting to include them. New exports use version 2 to record the fixed seeds and random split used. Version 1 recipes also replay, including saved source previews. [Example settings file](classroom/cauchy-curve.json)

For an overfitting exercise on **Gap filling**, choose the degree-five polynomial source. Use measurement seed 23, a 10% center gap and the random 30% holdout. Sweep degrees 0 through 20. Compare degrees 5, 10 and 20 on training error and predict which will do best on the held-out readings before revealing them. Try spline knots or tree leaves on the same split, then repeat on a fresh measurement draw. [Four-family classroom trial](docs/validation/viewer-iterations.md#sweeping-four-model-families-to-20)

Try a random split and the one-, three- and ten-region alternatives on the same sample, keeping the model and test count fixed. **Same model, different splits** compares their scores and the median x distance from a test point to its nearest training point. Predict which design will leave a typical test reading furthest from training. For time-series forecasting, use the separate forecasting page, which holds out a later period.

Click a sidebar header to expand its settings and click it again to fold them. A light red panel holds unapplied edits. Reopen it and choose **Apply changes** or **Discard changes**. Folding the panel preserves the draft and the experiment you are inspecting. Open **Source** to edit the generator. Type a precise decimal, click its arrows or use the keyboard’s up and down arrows to change a parameter and see the preview. **Keep current experiment** discards a source edit. Applying a changed source rebuilds the measurements and split using the displayed measurement seed. To take that experiment to another session, use **Export settings**.

Random polynomials use Chebyshev terms so that several coefficients can shape the curve across the interval, including its middle. Choose **Powers of x** to enter a familiar formula. Sine draws use separated frequencies, comparable amplitudes and independent phases. For a step function, each row adds its signed change at the specified x. Drawing two or more jumps gives a mix of large and small changes.

The **Driven pendulum**, **Thom map**, **Lorenz attractor** and **Autoregressive time series** reproduce the update rules from the original viewer. The horizontal axis follows time from the first update to the last. **New realization** changes the source seed and keeps the parameters. After **Apply changes**, new measurements sample the same trajectory, including its original random pushes. The measurement seed controls where you observe it and which measurement errors you draw.

For a quick demonstration, choose **Load notebook experiment** on the opening page. It loads the notebook’s two-wave source, uses all 80 readings from measurement seed 23, and sweeps through polynomial degree 12. Choose **Reveal test** and compare degrees 7 and 12.

Choose **Natural cubic spline**, **Trigonometric regression** or **Regression tree** to compare knot counts, harmonic counts or leaf limits. The comparison table keeps the selected fits on the current split, including different periods for trigonometric regression. The natural spline continues as a straight line past each training boundary. Its maximum number of interior knots is the number of distinct training x values minus two.

**Linear interpolation** joins consecutive training readings. Try **Box** or **Gaussian** smoothing. Smoothing first averages nearby training readings before joining them. Interpolating first averages along the line you just drew. Enter a maximum box width or Gaussian σ in x units. A maximum of 0.4 compares plain interpolation with widths 0.04, 0.08 and so on through 0.4. Predictions stop at the two training extremes. A partial MSE gives the error at the covered positions, and the score panel shows how many were covered.

To fit the default five-component sine source, choose **Trigonometric regression**, set **Period** to 2 and **Maximum harmonics** to 5. This fits an offset and the sine and cosine coefficients at 0.5, 1, 1.5, 2 and 2.5 cycles per x unit. Try the same fit after changing one source frequency to 1.3. The model still uses the harmonics of the period you supplied. [How the frequencies are chosen](docs/technical-roadmap.md#how-can-students-estimate-sinusoidal-frequencies)

To serve the same page locally, run `python3 -m http.server 8765 --bind 127.0.0.1` from this directory and open [the local viewer](http://127.0.0.1:8765/). Keep that terminal command running while using the localhost URL.

Polynomial fits run in a browser worker using BigInt fixed-point arithmetic. The other families use double precision. The historical slides remain the reference for the MAPM comparison.

## Time-series forecasting

Open [Time-series forecasting](forecast.html). It’s Monday morning on a simulated campus. You have four weeks of hourly power readings. Would you use the same forecast for the next hour and for the whole week?

1. Compare **Repeat yesterday** with **Weekly average**. What happens if you use Sunday’s pattern on a teaching day? Try **ARMA(1,1)** and choose a model before seeing the readings.
2. Select **Reveal test**. Compare the checked scores for **1 hour**, **24 hours** and **7 days**. Each column covers the whole interval from the same cutoff. RMSE gives the error in kilowatts. A single hour gives you just one error.
3. Use **Next week** to move the cutoff forward by seven days. The models learn from the latest four weeks. Which rankings change? Repeat before recommending a model.

Choose **AR or ARMA simulation** to vary the coefficients, shocks and seed. Can the model that generated the series lose on a short test block?

For observed data choose **CSV file**. Open a regularly spaced `date,value` series with ISO dates or timestamps and numeric readings. The file stays in your browser. Set training and test lengths and choose **Fit and forecast**. On hourly data, use a cycle of 24 for daily models or 168 to compare daily and weekly models together. Allow at least two training cycles. Use 0 to omit seasonal models.

## Source separation

Choose **Source separation** in the exercise tabs. The first draw mixes a five-frequency sine source and a five-step source at four sensors using linear distance falloff and independent Gaussian noise (σ = 0.01). Click a colored source on the ring to open its editor and waveform, or click a sensor to inspect its measured points and source weights. Predict what its signal looks like, then select **Show clean mixture** to overlay the noiseless curve for that sensor. Each new recording starts with the curves hidden. **Other signals** below the preview lets you browse the remaining sources and sensors by their waveforms. Every channel uses the same ten-second recording.

Fold the ring by clicking its count heading, such as **2 sources · 6 sensors**. The folded source editor shows the selected family and complexity. **Apply changes** accepts an edit. **Generate new source** draws another source with the current settings. Expand **Sensor measurements** to change the noise, observation count or distance weighting, then generate a fresh draw or use a specific seed. Its folded summary describes the displayed recording and flags pending changes.

Choose **Compute principal components** and predict which original signal each score resembles. **Reveal sources** displays the time-aligned originals and their signed correlations. In the opening recording, PC1 most closely follows the step (+0.901) and PC2 the sine (+0.905). To see how noise affects recovery on the same sources, set the Gaussian standard deviation to 0.5 and the measurement seed to 23, choose **Apply changes**, then compute again. Orange cells show inverted matches, blue cells show aligned matches, and their color fades toward white as the correlation approaches zero. Change the source order or flip the sign of a component to inspect a match. **Component weights by sensor** shows how the centered measurements combine to form each score. Try one source with zero noise, then add a second and see how the fraction of variance and the correlations change. [Open Source separation online](https://vnannen.github.io/signals-and-models/source-separation.html) · [Open the local exercise](source-separation.html)

### Try heartbeat and muscle activity

Click **S1**, choose **Pulse → Heartbeat**, and leave **Event counter** at 1 to inspect a single beat. Set it to 3 to compare the quiet intervals, or enter any whole number up to 30. **Preview full 10-second recording** shows the interval sampled by the sensors. The seed controls come last. Choose **Apply changes**. For **S2**, choose **Burst → Diaphragm muscle**. The preset averages 1.6 seconds of activity and 2.4 seconds of quiet. **Regular vibration** uses the same timing and envelope with a different carrier. **Eye blink** under Pulse gives a broader asymmetric event with optional pairs. Both families are also available in Model selection.

For a first PCA example, use four sensors. Set the **Heartbeat** amplitude to **4** and keep the **Diaphragm muscle** defaults. In **Sensor measurements**, choose **Inverse square**, **2,001** observations, **Gaussian** noise with standard deviation **0.1**, and fixed seed **23**. With both source seeds at 23, PC1 matches the heartbeat (correlation +0.966) and PC2 matches the muscle (+0.965). Ask students to predict what happens if they change only the weighting to **Inverse distance**. [Ring and three-dimensional comparison](docs/scientific-journal.md#would-a-three-dimensional-sensor-array-separate-the-heartbeat-and-diaphragm-better)

To test whether more sensors help, start with two sensors. Expand **Sensor measurements**, set **Distance weighting** to **Linear falloff**, enter **2,001** observations per sensor, enter fixed seed **23** and choose **Apply changes**. This samples ten seconds at 200 samples/s. Compute PCA, reveal the sources and record which component correlates most strongly with each source. Change the sensor count under **System**, choose **Apply changes**, and repeat with four and six sensors. The sources and the noise at shared sensor positions stay fixed. The limit is three sensors per source, up to twelve for four sources. [Open Source separation](source-separation.html)

## Build the desktop app

On the computer you want to build for, use Node.js 24 and pnpm 11.25.0. On macOS, the build also uses the Xcode Command Line Tools. The first build downloads Electron. From this repository run

```sh
cd desktop
pnpm install --frozen-lockfile
pnpm run build
pnpm test
```

The output is in `dist/` at the repository root. On macOS the build creates an app bundle and a ZIP for the Mac's processor. The app carries an ad-hoc signature for local testing. Distribution to students on other Macs calls for a Developer ID signature and Apple notarization. Windows and Linux builds produce a folder containing the executable and its supporting files. Keep the whole folder together. [Electron signing guide](https://www.electronjs.org/docs/latest/tutorial/code-signing)

The desktop test opens a separate copy of the experiment, switches its renderer offline, and checks both curve exercises, the model and smoothing sweeps, limits on small training sets, the Python worksheet, forecasting from a local CSV and source separation from the sensor ring. To test an extracted ZIP, set `VIEWER_EXECUTABLE` to the full path of its executable before running `pnpm test`.

## Project documentation

| To find | Read |
| --- | --- |
| Who uses the viewer and what counts as success | [Requirements](docs/requirements.md) |
| Which student capability comes next | [Development roadmap](ROADMAP.md) |
| How the current app works and where the next lesson changes it | [Architecture](docs/architecture.md) |
| How to reproduce a browser trial or verify a calculation | [Browser trial log](docs/validation/viewer-iterations.md) · [Reference experiment](docs/validation/reference-experiment.md) |
| What experiments have shown and which scientific questions are open | [Scientific journal](docs/scientific-journal.md) · [Technical roadmap](docs/technical-roadmap.md) |
| Why a requirement, design or priority changed | [Project journal](docs/project-journal.md) |
| What to record with a change or at a tested checkpoint | [Commit playbook](docs/commit-playbook.md) · [Milestone playbook](docs/milestone-playbook.md) |

## Run the reference exercise

From this directory, run the following command with Python 3.9 or newer. It prints the training and test mean squared errors and checks the fitted coefficients and predictions against the hand calculation.

```sh
python3 reference_experiment.py
```

Run the browser model checks with `node --test tests/*.test.cjs`.
