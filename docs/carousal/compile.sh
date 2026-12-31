#!/usr/bin/env bash
set -Eeuo pipefail

# Always run from the directory containing this script.
cd "$(dirname "$0")"

FILE_NAME="CountryCharm_Engineering_Reflection_Carousel"
MAIN_FILE="$FILE_NAME.tex"
BUILD_DIR="build"

if [[ ! -f "$MAIN_FILE" ]]; then
    echo "Error: $MAIN_FILE was not found."
    exit 1
fi

mkdir -p "$BUILD_DIR"

if command -v latexmk >/dev/null 2>&1; then
    echo "Compiling with XeLaTeX via latexmk..."
    latexmk \
        -xelatex \
        -shell-escape \
        -interaction=nonstopmode \
        -halt-on-error \
        -file-line-error \
        -outdir="$BUILD_DIR" \
        "$MAIN_FILE"

    cp "$BUILD_DIR/$FILE_NAME.pdf" "./"

elif command -v xelatex >/dev/null 2>&1; then
    echo "latexmk not found. Using XeLaTeX directly..."
    xelatex \
        -shell-escape \
        -interaction=nonstopmode \
        -halt-on-error \
        -file-line-error \
        -output-directory="$BUILD_DIR" \
        "$MAIN_FILE"

    xelatex \
        -shell-escape \
        -interaction=nonstopmode \
        -halt-on-error \
        -file-line-error \
        -output-directory="$BUILD_DIR" \
        "$MAIN_FILE"

    cp "$BUILD_DIR/$FILE_NAME.pdf" "./"


else
    echo "Error: Install XeLaTeX or latexmk first."
    exit 1
fi

echo
echo "Compilation completed."
echo "PDF location: $BUILD_DIR/$FILE_NAME.pdf"
echo "Auxiliary files are kept inside: $BUILD_DIR/"
