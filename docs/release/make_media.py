"""Run after `lecodes test`: python3 docs/release/make_media.py (Pillow + GStreamer)."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import subprocess
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
SOURCE = OUT.parents[1] / "tests/.artifacts/collection"
BRAND = OUT / "brand"
SHOTS = OUT / "screens"
for folder in (BRAND, SHOTS):
    folder.mkdir(exist_ok=True)
BG, INK, BLUE, MUTED = "#07090b", "#eef1f3", "#1d9bf0", "#abb4ba"


def font(size, bold=False):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/" + name, size)


def mark(i):
    image = Image.new("RGB", (1024, 1024), BG)
    d = ImageDraw.Draw(image)
    if i == 1:
        d.line([(185, 305), (185, 713), (835, 713), (835, 305)], fill=INK, width=42)
        d.rounded_rectangle((240, 388, 689, 658), radius=22, fill=INK)
        d.line((707, 345, 813, 345), fill=BLUE, width=32)
        for x in (707, 813):
            d.line((x, 295, x, 395), fill=BLUE, width=29)
    elif i == 2:
        d.rounded_rectangle((164, 164, 860, 860), radius=100, fill=BLUE)
        d.polygon([(275, 367), (512, 239), (753, 367), (512, 501)], fill=INK)
        d.polygon([(275, 406), (493, 531), (493, 776), (275, 650)], fill=BG)
        d.polygon([(536, 528), (753, 406), (753, 650), (536, 776)], fill="#164d70")
    else:
        d.line([(200, 794), (200, 230), (794, 230)], fill=INK, width=57)
        for j in range(5):
            x = 330 + j * 95
            d.line((x, 239, x, 345 if j % 2 == 0 else 307), fill=INK, width=23)
        d.line([(343, 630), (457, 738), (804, 416)], fill=BLUE, width=68)
    return image


names = ["Зазор", "Объём", "Мерка"]
board = Image.new("RGB", (1080, 810), "#171b1e")
for i, name in enumerate(names, 1):
    logo = mark(i)
    logo.save(BRAND / f"icon-{i}.png")
    cover = Image.new("RGB", (1600, 900), BG)
    d = ImageDraw.Draw(cover)
    cover.paste(logo.resize((590, 590), Image.Resampling.LANCZOS), (945, 135))
    d.text((88, 237), "Влезет?", font=font(112, True), fill=INK)
    d.multiline_text((94, 407), ["Поместится в нишу?\nПроверьте до покупки.", "Примерка мебели\nв вашем масштабе.", "Измерьте проём.\nУзнайте запас."][i-1],
                     font=font(54), fill=INK, spacing=12)
    d.line((96, 716, 1504, 716), fill="#43494d", width=2)
    d.text((94, 748), "Мебель и техника   /   Размеры в сантиметрах", font=font(29), fill=MUTED)
    cover.save(BRAND / f"cover-{i}.png")
    y = (i-1)*270
    board.paste(logo.resize((180,180), Image.Resampling.LANCZOS), (25, y+50))
    board.paste(cover.resize((426,240), Image.Resampling.LANCZOS), (626, y+15))
    ImageDraw.Draw(board).text((225,y+108), f"{i:02}   {name}", font=font(34,True), fill=INK)
board.save(BRAND / "options.png")

stages = [
    ("home", "До покупки", ["Поместится ли комод в нишу?", "Ответ можно получить без камеры."]),
    ("add", "Карточка товара", ["Здесь можно найти размеры по ссылке", "или фото. Для этой примерки выбираем", "«Ввести размеры вручную»."]),
    ("dims", "Габариты комода", ["Ширина 120 см, глубина 42 см,", "высота 78 см. Выбираем", "«Проверить без камеры»."]),
    ("plan", "Замеры ниши", ["Ширина 126 см, глубина 52 см,", "высота 91 см. Нажимаем «К результату»."]),
    ("result", "Остаётся 6 см", ["По ширине остаётся 6 см, по глубине", "10 см, по высоте 13 см. Сохраняем", "примерку в историю."]),
    ("history", "История", ["Находим комод по названию и запасу.", "Открываем запись на этом устройстве."]),
    ("saved", "Повторная примерка", ["Можно вернуться к записи", "и примерить тот же комод снова."]),
]
with TemporaryDirectory() as tmp:
    for i, (key, title, lines) in enumerate(stages):
        source_name = "plan-overview" if key == "plan" else key
        im = Image.open(SOURCE / f"{source_name}.png").convert("RGB")
        im.save(SHOTS / f"{key}.png")
        frame = Image.new("RGB", (1280,720), BG)
        d = ImageDraw.Draw(frame)
        d.text((60,70), "Влезет?   /   Ручная примерка", font=font(25), fill=MUTED)
        d.text((58,195), title, font=font(49,True), fill=INK)
        d.multiline_text((60,305), "\n".join(lines), font=font(29), fill=INK, spacing=15)
        d.text((60,625), f"{i+1} / 7     •     Демонстрация интерфейса", font=font(22), fill=MUTED)
        d.rectangle((60,595,752,598), fill="#313638")
        d.rectangle((60,595,60+(i+1)*99,598), fill=BLUE)
        im.thumbnail((302,655),Image.Resampling.LANCZOS)
        frame.paste(im,(860,32))
        path = Path(tmp)/f"{i*10:03}.jpg"
        frame.save(path,quality=95)
        for j in range(1,10):
            os.link(path,Path(tmp)/f"{i*10+j:03}.jpg")
    subprocess.run(["gst-launch-1.0","-q","multifilesrc",f"location={tmp}/%03d.jpg","stop-index=69",
                    "caps=image/jpeg,framerate=1/1","!","jpegdec","!","videoconvert","!","videorate","!",
                    "video/x-raw,format=I420,framerate=24/1","!","x264enc","speed-preset=veryfast","!",
                    "h264parse","!","mp4mux","faststart=true","!","filesink",f"location={OUT}/demo.mp4"],check=True)
