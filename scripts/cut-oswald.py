# Cuts the site's condensed face from Oswald by The Oswald Project Authors (SIL OFL 1.1,
# app/fonts/oswald/LICENSE.txt), for the footer's column labels and the tracker stamps' lettering. Every weight
# (200 to 700, the variable font's whole range) and OpenType feature is kept; only the characters are cut, to the
# letters, the digits, the space and the few marks the labels and stamps use (- / . , · ' ’ & ( ) :), so nothing
# on them falls back to another face:
#   app/fonts/oswald/Oswald-core.woff2
#
# The source is the variable font from https://github.com/google/fonts (ofl/oswald/Oswald[wght].ttf, version
# 4.103, SHA-256 5b38c246e255a12f5712d640d56bcced0472466fc68983d2d0410ec0457c2817), not kept in the project.
# fonttools and brotli live in .toolchain/fonttools (see scripts/cut-allo-titles.py).
# Run:  python3 -I scripts/cut-oswald.py <Oswald[wght].ttf> app/fonts/oswald "$PWD/.toolchain/fonttools"
import sys

sys.path.insert(0, sys.argv[3])
from fontTools import subset  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402

src, outdir = sys.argv[1], sys.argv[2]

text = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "abcdefghijklmnopqrstuvwxyz"
    "0123456789"
    " -/.,·'’&():"
)

font = TTFont(src)
options = subset.Options()
options.layout_features = ["*"]
options.flavor = "woff2"
options.name_IDs = ["*"]
options.notdef_outline = True
sub = subset.Subsetter(options)
sub.populate(text=text)
sub.subset(font)
out = f"{outdir}/Oswald-core.woff2"
font.flavor = "woff2"
font.save(out)
print("wrote", out)
