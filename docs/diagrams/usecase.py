"""Use Case диаграмм (matplotlib-аар зурав)."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, FancyBboxPatch

plt.rcParams["font.family"] = "DejaVu Sans"
fig, ax = plt.subplots(figsize=(13, 9.5), dpi=160)
ax.set_xlim(0, 13); ax.set_ylim(0, 9.5); ax.axis("off")

INK, LINE, FILL = "#1f2933", "#5b6b7b", "#eef3f8"

# Системийн хил
ax.add_patch(FancyBboxPatch((3.0, 0.3), 6.9, 8.6, boxstyle="round,pad=0.02,rounding_size=0.15",
                            fc="white", ec=INK, lw=1.4))
ax.text(6.45, 8.65, "Номын сангийн систем", ha="center", fontsize=13, weight="bold", color=INK)

def actor(x, y, name):
    ax.add_patch(plt.Circle((x, y + 0.55), 0.16, fc="white", ec=INK, lw=1.4))
    ax.plot([x, x], [y + 0.39, y - 0.05], color=INK, lw=1.4)
    ax.plot([x - 0.28, x + 0.28], [y + 0.25, y + 0.25], color=INK, lw=1.4)
    ax.plot([x, x - 0.22], [y - 0.05, y - 0.4], color=INK, lw=1.4)
    ax.plot([x, x + 0.22], [y - 0.05, y - 0.4], color=INK, lw=1.4)
    ax.text(x, y - 0.65, name, ha="center", fontsize=10.5, color=INK)
    return (x, y + 0.15)

UC = {}
def uc(key, x, y, text, w=2.9):
    ax.add_patch(Ellipse((x, y), w, 0.62, fc=FILL, ec=INK, lw=1.1))
    ax.text(x, y, f"{key}\n{text}", ha="center", va="center", fontsize=8.8, color=INK, linespacing=1.15)
    UC[key] = (x, y, w)

def edge(x, y, key):
    ux, uy, w = UC[key]
    ex = ux - w / 2 if x < ux else ux + w / 2
    ax.plot([x, ex], [y, uy], color=LINE, lw=0.9)

def rel(a, b, label):
    (x1, y1, _), (x2, y2, _) = UC[a], UC[b]
    ax.annotate("", xy=(x2, y2 + (0.31 if y2 < y1 else -0.31)), xytext=(x1, y1 + (-0.31 if y2 < y1 else 0.31)),
                arrowprops=dict(arrowstyle="->", ls="--", color=LINE, lw=0.9))
    ax.text((x1 + x2) / 2 + 0.08, (y1 + y2) / 2, label, fontsize=7.6, color=LINE, style="italic")

L, R = 4.9, 8.2
uc("UC-01", L, 8.0, "Бүртгүүлэх")
uc("UC-02", L, 7.1, "Нэвтрэх")
uc("UC-03", L, 6.2, "Ном хайх")
uc("UC-05", L, 5.2, "Ном зээлэх")
uc("UC-06", L, 4.2, "Зээл сунгах")
uc("UC-07", L, 3.2, "Миний зээл, торгууль харах")
uc("UC-12", 6.55, 0.95, "Мэдэгдэл илгээх", w=2.6)
uc("UC-04", R, 8.0, "Ном удирдах (нэмэх/устгах)")
uc("UC-08", R, 6.3, "Ном буцааж авах")
uc("UC-09", R, 5.0, "Торгууль тооцох")
uc("UC-10", R, 2.6, "Хугацаа хэтрэлт шалгах")
uc("UC-11", R, 3.8, "Торгууль төлөгдсөн болгох")

reader = actor(1.2, 6.0, "Уншигч")
student = actor(1.2, 2.6, "Оюутан")
lib = actor(11.6, 7.0, "Номын санч")
mail = actor(11.6, 1.2, "Имэйл үйлчилгээ")

# Удамшил: Оюутан → Уншигч (хоосон гурвалжин сум)
ax.annotate("", xy=(1.2, 5.15), xytext=(1.2, 3.35), arrowprops=dict(arrowstyle="-|>", color=INK, lw=1.1, fc="white"))

for k in ["UC-01", "UC-02", "UC-03", "UC-05", "UC-06", "UC-07"]:
    edge(1.5, 6.15, k)
for k in ["UC-02", "UC-04", "UC-08", "UC-10", "UC-11"]:
    edge(11.3, 7.15, k)
edge(11.3, 1.35, "UC-12")

rel("UC-08", "UC-09", "«include»")
ax.annotate("", xy=(6.5, 1.27), xytext=(6.4, 4.95), arrowprops=dict(arrowstyle="->", ls="--", color=LINE, lw=0.9))
ax.text(6.45, 1.75, "«include»", fontsize=7.6, color=LINE, style="italic", rotation=90, ha="right")
ax.annotate("", xy=(7.4, 1.15), xytext=(7.9, 2.3), arrowprops=dict(arrowstyle="->", ls="--", color=LINE, lw=0.9))
ax.text(7.75, 1.55, "«include»", fontsize=7.6, color=LINE, style="italic")

plt.savefig("usecase.png", bbox_inches="tight", facecolor="white")
