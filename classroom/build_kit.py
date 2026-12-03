"""Bundle the offline browser viewer, editable notebooks and reading copies with their results."""

import argparse
from base64 import b64encode
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

import nbformat
from nbclient import NotebookClient
from nbconvert import HTMLExporter
from pygments.formatters import HtmlFormatter

ROOT = Path(__file__).resolve().parents[1]
WORKSHEETS = {
    "worked-notebook.html": (Path("web/one-sample-many-samples.ipynb"), "Does the same polynomial win again?"),
    "five-fold.html": (Path("classroom/five-fold-model-selection.ipynb"), "Five-fold cross-validation"),
}


def reading_copy(notebook, title):
    book = nbformat.read(ROOT / notebook, as_version=4)
    with TemporaryDirectory() as work:
        NotebookClient(book, kernel_name="python3", timeout=90).execute(cwd=work)
    template = """{% extends 'basic/index.html.j2' %}
{% block codecell scoped %}
{% if cell.metadata.get('jupyter', {}).get('source_hidden') %}
<details><summary>{% if cell.id == "replay-helper" %}Show the seed-replay code{% else %}Show the calculation{% endif %}</summary>{{ super() }}</details>
{% else %}{{ super() }}{% endif %}
{% endblock codecell %}"""
    exporter = HTMLExporter(template_name="basic", raw_template=template,
                            exclude_input_prompt=True, exclude_output_prompt=True)
    cells, _ = exporter.from_notebook_node(book)
    colors = HtmlFormatter().get_style_defs(".highlight")
    # Chrome gives local files separate origins. A data URL downloads from the open page.
    notebook_data = b64encode((ROOT / notebook).read_bytes()).decode("ascii")
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Signals &amp; Models</title>
<style>
body {{ max-width: 52rem; margin: auto; padding: 1.5rem; color: #202a40; font: 1rem/1.55 system-ui, sans-serif; }}
footer {{ margin-top: 2rem; color: #4a5b74; font-size: .8125rem; }}
a {{ color: #17588c; }} nav {{ display: flex; flex-wrap: wrap; gap: 1.25rem; }}
h1, h2, h3 {{ line-height: 1.2; }} h2 {{ margin-top: 2rem; }}
.anchor-link {{ display: none; }} pre {{ padding: .8rem; overflow-x: auto; background: #f3f5f8; }}
img {{ max-width: 100%; height: auto; }} th, td {{ padding: .25rem .6rem; text-align: right; }}
{colors}
</style></head><body>
<nav><a href="index.html">Open Signals &amp; Models</a>
<a href="data:application/octet-stream;base64,{notebook_data}" download="{notebook.name}">Download the editable notebook</a></nav>
<main>{cells}</main>
<footer>© 2026 Volker Nannen</footer>
</body></html>"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh-preview", action="store_true", help="Update the checked-in notebook reading copies.")
    args = parser.parse_args()
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    output = dist / "signals-and-models-classroom.zip"
    readers = {page: reading_copy(notebook, title) for page, (notebook, title) in WORKSHEETS.items()}
    if args.refresh_preview:
        for page, reader in readers.items():
            (ROOT / page).write_text(reader, encoding="utf-8")
    files = [Path("index.html"), Path("missing-data.html"), Path("source-separation.html"), Path("forecast.html"),
             Path("classroom/cauchy-curve.json"), Path("classroom/story-selection.docx")]
    files.extend(notebook for notebook, _ in WORKSHEETS.values())
    for extension in ("*.js", "*.css"):
        files.extend(sorted(path.relative_to(ROOT) for path in (ROOT / "web").glob(extension)))
    with TemporaryDirectory(dir=dist) as work:
        archive = Path(work) / output.name
        with ZipFile(archive, "w", compression=ZIP_DEFLATED) as kit:
            for name in files:
                kit.write(ROOT / name, f"{output.stem}/{name.as_posix()}")
            for page, reader in readers.items():
                kit.writestr(f"{output.stem}/{page}", reader)
        archive.replace(output)
    print(output)


if __name__ == "__main__":
    main()
