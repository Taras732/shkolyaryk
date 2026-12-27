"""Генерує українську озвучку в public/audio/uk/ через edge-tts і переписує uk-audio-manifest.ts.

Фраза й ціль — ОКРЕМИМИ файлами (рішення 09.10.2026): «Знайди букву» + пауза + «бе».
Злита фраза «Знайди букву бе» звучала нечітко — назва букви губилася в кінці речення.
Назви букв і цифр — повільніше, кожна як самостійне слово.

Тексти беруться з src/games/shared/spoken-names.ts (джерело правди).
Запуск: python scripts/gen-uk-audio.py   (потрібен pip install edge-tts)
"""
import asyncio
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

import edge_tts

VOICE = "uk-UA-PolinaNeural"
# англійські ключі (en_…) — британський голос, як у підручнику Academy Stars
EN_VOICE = "en-GB-SoniaNeural"
EN_RATE = "-20%"
RATE_PHRASE = "-15%"
RATE_NAME = "-35%"  # назва букви/цифри — повільно й чітко
# слова — майже звичайний темп: на -35% синтезатор «ковтав» кінець («кіт» звучав як «кін», 09.10)
RATE_WORD = "-15%"

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio" / "uk"
NAMES = ROOT / "src" / "games" / "shared" / "spoken-names.ts"
MANIFEST = ROOT / "src" / "games" / "shared" / "uk-audio-manifest.ts"


def items() -> dict[str, tuple[str, str]]:
    src = NAMES.read_text(encoding="utf-8")
    letters = re.search(r"UK_LETTER_NAMES[^{]*\{(.*?)\};", src, re.S).group(1)
    digits = re.search(r"UK_DIGIT_NAMES = \[(.*?)\];", src, re.S).group(1)
    out = {
        "p_find_letter": ("Знайди букву.", RATE_PHRASE),
        "p_find_digit": ("Знайди цифру.", RATE_PHRASE),
    }
    for ch, name in re.findall(r"(\S): '([^']+)'", letters):
        out[f"n_{ch}"] = (f"{name.capitalize()}.", RATE_NAME)
    for i, name in enumerate(re.findall(r"'([^']+)'", digits)):
        out[f"d_{i}"] = (f"{name.capitalize()}.", RATE_NAME)
    # буквар: слово-опора (w_<слово>) і знайомство з буквою (l_<буква>)
    names = dict(re.findall(r"(\S): '([^']+)'", letters))
    lsrc = (ROOT / "src" / "games" / "uk-letters" / "letters.ts").read_text(encoding="utf-8")
    for word in re.findall(r"\['([^']+)', '[^']+'\]", lsrc):
        out[f"w_{word}"] = (f"{word.capitalize()}!", RATE_WORD)
    for ch, word in re.findall(r"L\('(.)', '([^']+)'", lsrc):
        out[f"w_{word}"] = (f"{word.capitalize()}!", RATE_WORD)
        out[f"l_{ch}"] = (f"Це буква {names.get(ch, ch)}. {word.capitalize()}.", RATE_PHRASE)
    # склади (s_<СКЛАД>), протяжні звуки (c_<БУКВА>) і слова «склад + звук» — для «Зливаємо склади»
    ssrc = (ROOT / "src" / "games" / "uk-syllables" / "core.ts").read_text(encoding="utf-8")
    long_ = re.findall(r"'(.)'", re.search(r"LONG = \[(.*?)\]", ssrc).group(1))
    short_ = re.findall(r"'(.)'", re.search(r"SHORT = \[(.*?)\]", ssrc).group(1))
    vowels = re.findall(r"'(.)'", re.search(r"VOWELS = \[(.*?)\]", ssrc).group(1))
    for c in long_ + short_:
        for v in vowels:
            out[f"s_{c}{v}"] = (f"{(c + v).lower()}.", RATE_NAME)
    for c in long_:
        out[f"c_{c}"] = (f"{c.lower() * 6}.", "-50%")
    for word in re.findall(r"word: '([^']+)'", ssrc):
        out[f"w_{word.lower()}"] = (f"{word.capitalize()}!", RATE_WORD)
    # «Склади слово»: слова і плитки-склади
    bsrc = (ROOT / "src" / "games" / "syllable-build" / "core.ts").read_text(encoding="utf-8")
    for word, parts in re.findall(r"word: '([^']+)', parts: \[([^\]]+)\]", bsrc):
        out.setdefault(f"w_{word.lower()}", (f"{word.capitalize()}!", RATE_WORD))
        for p in re.findall(r"'([^']+)'", parts):
            if len(p) > 1:
                out.setdefault(f"s_{p}", (f"{p.lower()}.", RATE_NAME))
    for word in re.findall(r"L\('([^']+)'", bsrc):
        out.setdefault(f"w_{word.lower()}", (f"{word.capitalize()}!", RATE_WORD))
    for p in re.findall(r"'([А-ЯІЄЇҐ]{2})'", re.search(r"EXTRA_SYLS = \[(.*?)\]", bsrc).group(1)):
        out.setdefault(f"s_{p}", (f"{p.lower()}.", RATE_NAME))
    # «Що тут зайве?»: завдання і пояснення («Решта — фрукти»)
    osrc = (ROOT / "src" / "games" / "odd-one-out" / "core.ts").read_text(encoding="utf-8")
    out["p_odd"] = ("Що тут зайве?", RATE_PHRASE)
    out["p_remember"] = ("Запамʼятай!", RATE_PHRASE)
    out["p_changed"] = ("Що змінилось?", RATE_PHRASE)
    out["p_fly"] = ("Лови світлячків!", RATE_PHRASE)
    out["p_fly_bee"] = ("Лови світлячків, але не чіпай бджілку!", RATE_PHRASE)
    out["pre.done"] = ("Ура! Гру пройдено!", RATE_PHRASE)
    # Лічильна Гора (10.10)
    out["p_count"] = ("Скільки тут?", RATE_PHRASE)
    out["p_more"] = ("Де більше?", RATE_PHRASE)
    out["p_sum"] = ("Скільки разом?", RATE_PHRASE)
    out["p_share"] = ("Розклади порівну!", RATE_PHRASE)
    out["p_more_who"] = ("У кого більше?", RATE_PHRASE)
    out["p_pour"] = ("Налий рівно до зірочки!", RATE_PHRASE)
    # «Знайди колір» (10.10): фраза і назва окремо, як у «Знайди цифру»
    out["p_find_color"] = ("Знайди колір.", RATE_PHRASE)
    csrc = (ROOT / "src" / "games" / "colors-find" / "index.tsx").read_text(encoding="utf-8")
    cnames = re.search(r"COLOR_NAME[^{]*\{(.*?)\};", csrc, re.S).group(1)
    for cid, name in re.findall(r"(\w+): '([^']+)'", cnames):
        out[f"col_{cid}"] = (f"{name}.", RATE_NAME)
    # «Фігури» (10.10): «Знайди фігуру» + назва
    out["p_find_shape"] = ("Знайди фігуру.", RATE_PHRASE)
    ssrc2 = (ROOT / "src" / "games" / "shapes" / "index.tsx").read_text(encoding="utf-8")
    for sid, name in re.findall(r"(\w+): '([^']+)'", re.search(r"SHAPE_NAMES[^{]*\{(.*?)\};", ssrc2, re.S).group(1)):
        out[f"shape_{sid}"] = (f"{name}.", RATE_NAME)
    out["p_heavy"] = ("Хто важчий?", RATE_PHRASE)
    out["p_sort_size"] = ("Від маленького до великого!", RATE_PHRASE)
    out["p_sort_cycle"] = ("Що спочатку, а що потім?", RATE_PHRASE)
    out["p_maze"] = ("Проведи до смаколика!", RATE_PHRASE)
    out["p_sort_colors"] = ("Склади кульки за кольором!", RATE_PHRASE)
    out["p_assoc"] = ("Що з чим дружить?", RATE_PHRASE)
    # Друзі-звірята (10.10): фрази на дотик з src/pets/pets.ts
    psrc = (ROOT / "src" / "pets" / "pets.ts").read_text(encoding="utf-8")
    for pid, body in re.findall(r"^  (\w+): \{ id: '\w+'(.*?)\} \}", psrc, re.S | re.M):
        m = re.search(r"say: \{ hi: '([^']+)', head: '([^']+)', belly: '([^']+)', nose: '([^']+)'", body)
        if m:
            for k, t in zip(("hi", "head", "belly", "nose"), m.groups()):
                out[f"pet_{pid}_{k}"] = (t, RATE_PHRASE)
    out["pet.yum"] = ("Ням-ням! Смачно!", RATE_PHRASE)
    out["pet.hungry"] = ("Кошик порожній. Пограй трішки, і я поїм!", RATE_PHRASE)
    out["pet.chosen"] = ("Шшш, твій друг спить. Пограй, і він прокинеться!", RATE_PHRASE)
    out["pet.sleeping"] = ("Шшш, друг спить. Пограй, і він прокинеться!", RATE_PHRASE)
    out["pet.woke_hi"] = ("Ура! Привіт! Будемо дружити!", RATE_PHRASE)
    out["pet.snack"] = ("Ласощі вже в кошику!", RATE_PHRASE)
    out["pet.pick"] = ("Обери свого друга на головній!", RATE_PHRASE)
    fsrc = (ROOT / "src" / "pets" / "PetFinish.tsx").read_text(encoding="utf-8")
    for place, what in re.findall(r"^  (\w+): '([^']+)',$", re.search(r"LEARNED[^{]*\{(.*?)\};", fsrc, re.S).group(1), re.M):
        out[f"learn_{place}"] = (f"Ням-ням! Тепер я теж трошки {what}!", RATE_PHRASE)
    out["pet.woke"] = ("Ой, я спав… Привіт!", RATE_PHRASE)
    out["pet.hi"] = ("Привіт!", RATE_PHRASE)
    out["poc.sleep"] = ("Добраніч. Завтра пограємо", RATE_PHRASE)
    out["pet.wantapple"] = ("Пограймо «На сьогодні» — там ростуть яблучка!", RATE_PHRASE)
    out["pet.nosnack"] = ("Ласощі зʼявляються за ігри. Пограй ще трішки!", RATE_PHRASE)
    ssk = (ROOT / "src" / "pets" / "skills.ts").read_text(encoding="utf-8")
    for place, to in re.findall(r"^  (\w+): '([^']+)',$", re.search(r"GO_TO[^{]*\{(.*?)\};", ssk, re.S).group(1), re.M):
        out[f"rec_{place}"] = (f"Ходімо {to}! Я там ще мало вмію.", RATE_PHRASE)
    out["p_find_sym"] = ("Знайди", RATE_PHRASE)
    usrc = (ROOT / "src" / "games" / "ua-symbols" / "index.tsx").read_text(encoding="utf-8")
    for sid, say in re.findall(r"\{ id: '(\w+)', say: '([^']+)'", usrc):
        out[f"sym_{sid}"] = (f"{say}.", RATE_NAME)
    out["p_find_season"] = ("Знайди", RATE_PHRASE)
    for sid, say in (("winter", "зиму"), ("spring", "весну"), ("summer", "літо"), ("autumn", "осінь")):
        out[f"season_{sid}"] = (f"{say}.", RATE_NAME)
    for wid, say in (("sunny", "сонечко"), ("rainy", "дощик"), ("snowy", "сніг"), ("windy", "вітер")):
        out[f"weather_{wid}"] = (f"{say}.", RATE_NAME)
    out["p_sinkfloat"] = ("Плаває чи тоне? Торкнись, де воно буде!", RATE_PHRASE)
    out["p_habitat"] = ("Де живе", RATE_PHRASE)
    hsrc = (ROOT / "src" / "games" / "animals-habitat" / "kids.tsx").read_text(encoding="utf-8")
    for aid, name in re.findall(r"\{ id: '(\w+)', name: '([^']+)', hab:", hsrc):
        out[f"hab_an_{aid}"] = (f"{name}?", RATE_NAME)
    for mid, ask in (("joy", "Хто радіє?"), ("sad", "Хто сумує?"), ("wow", "Хто дивується?"), ("sleepy", "Хто хоче спати?")):
        out[f"mood_{mid}"] = (ask, RATE_PHRASE)
    out["p_plant"] = ("Що потрібно квіточці?", RATE_PHRASE)
    out["br_in"] = ("Вдих…", RATE_PHRASE)
    out["br_out"] = ("Видих…", RATE_PHRASE)
    out["plant_dry"] = ("Мені сухо!", RATE_PHRASE)
    out["plant_dark"] = ("Мені темно!", RATE_PHRASE)
    out["garden.hello"] = ("Посади насінинку, полий і дай сонечка. Завтра підросте!", RATE_PHRASE)
    out["garden.nowater"] = ("Водичка закінчилась. Пограй у «На сьогодні» — і буде ще!", RATE_PHRASE)
    out["garden.grew"] = ("Ура, підросло! Завтра — ще більше!", RATE_PHRASE)
    out["garden.harvest"] = ("Урожай! Віднесемо другу в кошик.", RATE_PHRASE)
    out["garden.planted"] = ("Посадили! Тепер полий і дай сонечка.", RATE_PHRASE)
    out["dw_q"] = ("Що вдягнути другові?", RATE_PHRASE)
    for wid, say in (("sunny", "Сонечко пече!"), ("rainy", "Іде дощик!"), ("snowy", "Падає сніг!"), ("windy", "Дме вітер!")):
        out[f"dw_{wid}"] = (say, RATE_PHRASE)
    out["p_who_sings"] = ("Хто так співає?", RATE_PHRASE)
    asrc = (ROOT / "src" / "games" / "animal-sounds" / "index.tsx").read_text(encoding="utf-8")
    for aid, snd in re.findall(r"\{ id: '(\w+)', name: '[^']+', sound: '([^']+)' \}", asrc):
        out[f"snd_{aid}"] = (snd, RATE_WORD)
    out["dress.hello"] = ("Одягни мене!", RATE_PHRASE)
    out["dress.hello_empty"] = ("Одягни мене! Ще речі — у грі «Що вдягнути?»", RATE_PHRASE)
    out["xylo.hello"] = ("Послухай і повтори за мною!", RATE_PHRASE)
    out["color.hello"] = ("Обери фарбу й торкнись малюнка!", RATE_PHRASE)
    out["gears.rule"] = ("Зубчики штовхають сусіда — тому він крутиться в інший бік. Куди крутитиметься остання?", RATE_PHRASE)
    out["gears.q"] = ("Куди крутитиметься остання?", RATE_PHRASE)
    out["ice.make"] = ("Зробимо морозиво для друга! Налий сік у формочку.", RATE_PHRASE)
    out["ice.predict"] = ("Що буде з морозивом на сонечку?", RATE_PHRASE)
    out["ice.refreeze"] = ("Як знову зробити морозиво?", RATE_PHRASE)
    out["ice.freeze"] = ("Тепер — у морозилку!", RATE_PHRASE)
    out["ice.ready"] = ("Дзинь! Морозиво готове — для друга!", RATE_PHRASE)
    out["raft.hello"] = ("Друг хоче на той берег! Кидай у воду — що плаває, стане плотом.", RATE_PHRASE)
    out["raft.float"] = ("Плаває! Беремо на пліт.", RATE_PHRASE)
    out["raft.sink"] = ("Бульк — потонуло!", RATE_PHRASE)
    out["raft.done"] = ("Пліт готовий! Пливемо!", RATE_PHRASE)
    out["hut.ask_flag"] = ("Повісь прапор над дверима!", RATE_PHRASE)
    out["hut.fact_flag"] = ("Прапор України — синій, як небо, і жовтий, як пшениця.", RATE_PHRASE)
    out["hut.ask_vyshyvanka"] = ("Повісь вишиванку на гачок!", RATE_PHRASE)
    out["hut.fact_vyshyvanka"] = ("Вишиванка — сорочка з вишитим візерунком.", RATE_PHRASE)
    out["hut.ask_kalyna"] = ("Постав калину у вазу!", RATE_PHRASE)
    out["hut.fact_kalyna"] = ("Калина — червона ягідка, символ України.", RATE_PHRASE)
    out["hut.ask_sunflower"] = ("Постав соняшник на підвіконня!", RATE_PHRASE)
    out["hut.fact_sunflower"] = ("Соняшник завжди тягнеться до сонечка.", RATE_PHRASE)
    out["hut.ask_pysanka"] = ("Поклади писанку на стіл!", RATE_PHRASE)
    out["hut.fact_pysanka"] = ("Писанка — розписане яєчко на Великдень.", RATE_PHRASE)
    out["hut.ask_nightingale"] = ("Поклич соловейка у віконце!", RATE_PHRASE)
    out["hut.fact_nightingale"] = ("Соловейко співає найкрасивіше.", RATE_PHRASE)
    out["pys.hello"] = ("Розпишемо писанку! Обери візерунок і торкнись пояска.", RATE_PHRASE)
    out["pys.done"] = ("Яка гарна писанка! Покладемо в хатинку друга.", RATE_PHRASE)
    out["gift.hello"] = ("Тобі подарунок! Відкрий коробку.", RATE_PHRASE)
    out["gift.none"] = ("Подивись, яка в нас гарна хатинка! Новий подарунок — після наступних занять.", RATE_PHRASE)
    out["gift.placed"] = ("Як гарно стало!", RATE_PHRASE)
    out["p_good"] = ("Молодець!", RATE_PHRASE)
    out["odd_same"] = ("Молодець! Решта — однакові.", RATE_PHRASE)
    for cid, plural in re.findall(r"id: '([a-z]+)', plural: '([^']+)'", osrc):
        out[f"odd_{cid}"] = (f"Молодець! Решта — {plural}.", RATE_PHRASE)
    # Лінії й відрізки, 1 клас (11.10): назви у знахідному відмінку після «Знайди»
    for lid, say in (("segment", "відрізок"), ("ray", "промінь"), ("line", "пряму"), ("curve", "криву лінію"),
                     ("polyline", "ламану"), ("closed", "замкнену ламану")):
        out[f"line_{lid}"] = (f"{say}.", RATE_NAME)
    out["p_measure"] = ("Яка довжина відрізка?", RATE_PHRASE)
    # Слова, 1 клас (11.10): усі слова гри — w_<слово>
    out["p_words_opp"] = ("Знайди протилежне за значенням.", RATE_PHRASE)
    out["p_words_close"] = ("Знайди близьке за значенням.", RATE_PHRASE)
    out["p_words_swap"] = ("Послухай уважно і знайди картинку.", RATE_PHRASE)
    out["p_words_multi"] = ("Що ще так називають?", RATE_PHRASE)
    wdsrc = (ROOT / "src" / "games" / "uk-words" / "data.ts").read_text(encoding="utf-8")
    for w in set(re.findall(r"(?:a|b|opp|word|pair): '([^']+)'", wdsrc)):
        out.setdefault(f"w_{w}", (f"{w.capitalize()}!", RATE_WORD))
    # Речення, 1 клас (11.10): повні речення, інтонація зі знака в кінці
    out["p_sen_count"] = ("Скільки слів у реченні?", RATE_PHRASE)
    out["p_sen_kind"] = ("Це слово чи речення?", RATE_PHRASE)
    out["p_sen_caps"] = ("Як правильно написати?", RATE_PHRASE)
    out["p_sen_fill"] = ("Доповни речення.", RATE_PHRASE)
    out["p_sen_mark"] = ("Який знак у кінці?", RATE_PHRASE)
    dsrc = (ROOT / "src" / "games" / "uk-sentences" / "data.ts").read_text(encoding="utf-8")
    for sid, text in re.findall(r"id: '(c\d+)', text: '([^']+)'", dsrc):
        out[f"sen_{sid}"] = (text, RATE_PHRASE)
    for sid, text, ans in re.findall(r"id: '(f\d+)', text: '([^']+)', answer: '([^']+)'", dsrc):
        out[f"sen_{sid}"] = (text.replace("___", ans), RATE_PHRASE)
    for sid, text, mark in re.findall(r"id: '(m\d+)', text: '([^']+)', mark: '([.?!])'", dsrc):
        out[f"sen_{sid}"] = (text + mark, RATE_PHRASE)
    # Звуки в слові, 1 клас (11.10)
    out["p_snd_vc"] = ("Голосний чи приголосний?", RATE_PHRASE)
    out["p_snd_hs"] = ("Твердий чи мʼякий?", RATE_PHRASE)
    out["p_snd_vv"] = ("Дзвінкий чи глухий?", RATE_PHRASE)
    out["p_snd_stress"] = ("Де наголос?", RATE_PHRASE)
    wsrc = (ROOT / "src" / "games" / "uk-sounds" / "words.ts").read_text(encoding="utf-8")
    for w in set(re.findall(r"word: '([^']+)'", wsrc)):
        out.setdefault(f"w_{w}", (f"{w.capitalize()}!", RATE_WORD))
    # Фігури й тіла, 1 клас (11.10): назви у знахідному відмінку після «Знайди»
    for sid, say in (("triangle", "трикутник"), ("quad", "чотирикутник"), ("square", "квадрат"), ("circle", "круг")):
        out[f"shp_{sid}"] = (f"{say}.", RATE_NAME)
    for sid, say in (("cube", "куб"), ("sphere", "кулю"), ("cylinder", "циліндр"), ("cone", "конус"), ("pyramid", "піраміду")):
        out[f"sld_{sid}"] = (f"{say}.", RATE_NAME)
    for oid, name in (("dice", "кубик"), ("ball", "мʼяч"), ("can", "банка"), ("cone", "ріжок морозива")):
        out[f"q_form_{oid}"] = (f"Яку форму має {name}?", RATE_PHRASE)
    out["p_shp_angles"] = ("Скільки кутів?", RATE_PHRASE)
    out["p_shp_sides"] = ("Скільки сторін?", RATE_PHRASE)
    out["p_pict"] = ("Подивись на малюнок.", RATE_PHRASE)
    # Простір і довжина, 1 клас (11.10): питання полиці (без «між»), дні тижня, частини доби
    stsrc = (ROOT / "src" / "games" / "space-time" / "index.tsx").read_text(encoding="utf-8")
    st_items = re.findall(r"\{ e: '[^']+', ins: '([^']+)', gen: '([^']+)' \}", stsrc)
    for ri, rel in enumerate(["над", "під", "ліворуч від", "праворуч від"]):
        for ii, (ins, gen) in enumerate(st_items):
            out[f"q_shelf_{ri}_{ii}"] = (f"Що лежить {rel} {ins if ri < 2 else gen}?", RATE_PHRASE)
    st_days = ["понеділок", "вівторок", "середа", "четвер", "пʼятниця", "субота", "неділя"]
    for di, d in enumerate(st_days):
        out[f"q_day_{di}_1"] = (f"Сьогодні {d}. Який день буде завтра?", RATE_PHRASE)
        out[f"q_day_{di}_0"] = (f"Сьогодні {d}. Який день був учора?", RATE_PHRASE)
    for pi, pa in enumerate(["ранку", "дня", "вечора", "ночі"]):
        out[f"q_part_{pi}"] = (f"Що буває після {pa}?", RATE_PHRASE)
    out["p_rib_long"] = ("Яка стрічка найдовша?", RATE_PHRASE)
    out["p_write_digit"] = ("Обведи цифру", RATE_PHRASE)
    out["p_mp_question"] = ("Яке питання підходить?", RATE_PHRASE)
    out["p_mp_story"] = ("Яка задача до виразу?", RATE_PHRASE)
    out["p_mp_build"] = ("Склади задачу до малюнка.", RATE_PHRASE)
    # Множення: як воно працює, 2 клас (11.10)
    out["p_mm_groups"] = ("Запиши множенням.", RATE_PHRASE)
    out["p_mm_special"] = ("Скільки вийде?", RATE_PHRASE)
    out["p_mm_unknown"] = ("Яке число сховалось?", RATE_PHRASE)
    out["p_mm_times"] = ("У скільки разів більше?", RATE_PHRASE)
    out["p_win_unknown"] = ("Яке число у віконці?", RATE_PHRASE)
    out["p_win_order"] = ("Порахуй у правильному порядку.", RATE_PHRASE)
    out["p_win_check"] = ("Як перевірити?", RATE_PHRASE)
    out["p_g2_circle"] = ("Де коло, а де круг?", RATE_PHRASE)
    out["p_g2_poly"] = ("Як називається фігура?", RATE_PHRASE)
    out["p_g2_polyline"] = ("Яка довжина ламаної?", RATE_PHRASE)
    out["p_g2_grid"] = ("Побудуй прямокутник.", RATE_PHRASE)
    out["p_ah_alpha"] = ("Розстав слова за алфавітом.", RATE_PHRASE)
    out["p_ah_hyph"] = ("Як правильно перенести слово?", RATE_PHRASE)
    out["p_ah_apos"] = ("Як правильно написати?", RATE_PHRASE)
    out["p_w2_plural2"] = ("Один — два. Як сказати?", RATE_PHRASE)
    out["p_w2_numeral"] = ("Яке слово відповідає на питання скільки?", RATE_PHRASE)
    out["p_w2_phrase"] = ("Яке слово підходить?", RATE_PHRASE)
    out["p_w2_group"] = ("На яке питання відповідає слово?", RATE_PHRASE)
    out["p_w2_stress"] = ("Де наголос у цьому слові?", RATE_PHRASE)
    out["p_w2_func"] = ("Як правильно написати?", RATE_PHRASE)
    out["p_t2_kind"] = ("Яке це речення за метою?", RATE_PHRASE)
    out["p_t2_extend"] = ("Поширимо речення.", RATE_PHRASE)
    out["p_t2_type"] = ("Це розповідь чи опис?", RATE_PHRASE)
    out["p_t2_title"] = ("Який заголовок найкращий?", RATE_PHRASE)
    out["p_t2_order"] = ("Склади текст: що спочатку, що потім?", RATE_PHRASE)
    out["p_r2_genre"] = ("Що це: казка, вірш, оповідання чи пізнавальний текст?", RATE_PHRASE)
    out["p_r2_book"] = ("Книжка.", RATE_PHRASE)
    out["p_r2_meaning"] = ("Що означає цей вислів?", RATE_PHRASE)
    out["p_r2_table"] = ("Прочитай таблицю.", RATE_PHRASE)
    out["p_r2_events"] = ("Прочитай текст.", RATE_PHRASE)
    # 3–4 клас (11.10.2026)
    out["p_n1000_digit"] = ("Яка цифра стоїть у цьому розряді?", RATE_PHRASE)
    out["p_n1000_compose"] = ("Яке це число?", RATE_PHRASE)
    out["p_n1000_sign"] = ("Порівняй числа. Який знак треба поставити?", RATE_PHRASE)
    out["p_n1000_extreme"] = ("Знайди потрібне число.", RATE_PHRASE)
    out["p_n1000_calc"] = ("Обчисли.", RATE_PHRASE)
    out["p_rem_rem"] = ("Поділи з остачею. Остача завжди менша за дільник.", RATE_PHRASE)
    out["p_rem_eq"] = ("Розвʼяжи рівняння. Чому дорівнює x?", RATE_PHRASE)
    out["p_rem_ineq"] = ("Яке число підходить? Підстав його замість x.", RATE_PHRASE)
    out["p_shop_price"] = ("Ціна, кількість, вартість. Прочитай задачу й знайди відповідь.", RATE_PHRASE)
    out["p_shop_unit"] = ("Спершу дізнайся, скільки припадає на одну штуку. Прочитай задачу.", RATE_PHRASE)
    out["p_shop_time"] = ("Скільки триває подія? Прочитай задачу й знайди відповідь.", RATE_PHRASE)
    out["p_circle_kind"] = ("Що підсвічено на малюнку: центр, радіус чи діаметр?", RATE_PHRASE)
    out["p_circle_conv"] = ("Діаметр удвічі більший за радіус. Знайди відповідь.", RATE_PHRASE)
    out["p_circle_grid"] = ("Яке коло має потрібний розмір? Одна клітинка дорівнює одному сантиметру.", RATE_PHRASE)
    out["p_p3_gender"] = ("Якого роду це слово?", RATE_PHRASE)
    out["p_p3_number"] = ("Один предмет чи багато?", RATE_PHRASE)
    out["p_p3_animate"] = ("На яке питання відповідає слово: хто чи що?", RATE_PHRASE)
    out["p_p3_proper"] = ("Це власна чи загальна назва?", RATE_PHRASE)
    out["p_p3_adj"] = ("Яке закінчення має прикметник?", RATE_PHRASE)
    out["p_p3_tense"] = ("У якому часі дієслово?", RATE_PHRASE)
    out["p_p3_ne"] = ("Як правильно писати?", RATE_PHRASE)
    out["p_p3_pron"] = ("Заміни слово займенником.", RATE_PHRASE)
    out["p_s3_subject"] = ("Яке слово — підмет?", RATE_PHRASE)
    out["p_s3_predicate"] = ("Яке слово — присудок?", RATE_PHRASE)
    out["p_s3_secondary"] = ("Яке слово — другорядний член речення?", RATE_PHRASE)
    out["p_s3_comma"] = ("Де правильно поставлена кома?", RATE_PHRASE)
    out["p_s3_type"] = ("Який це текст: розповідь, опис чи міркування?", RATE_PHRASE)
    out["p_s3_plan"] = ("Склади план: що спочатку, що потім?", RATE_PHRASE)
    out["p_w3_syn"] = ("Яке слово близьке за значенням?", RATE_PHRASE)
    out["p_w3_ant"] = ("Яке слово протилежне за значенням?", RATE_PHRASE)
    out["p_w3_alpha"] = ("Розстав слова за алфавітом.", RATE_PHRASE)
    out["p_w3_g"] = ("Яку букву вставити: г чи ґ?", RATE_PHRASE)
    out["p_w3_sounds"] = ("Скільки звуків у слові?", RATE_PHRASE)
    out["p_w3_datenum"] = ("Як записати дату цифрами?", RATE_PHRASE)
    out["p_w3_dateword"] = ("Як прочитати дату словами?", RATE_PHRASE)
    out["p_r3_genre"] = ("Що це за твір: байка, пʼєса, казка, вірш чи оповідання?", RATE_PHRASE)
    out["p_r3_text"] = ("Прочитай текст. Яке речення відповідає на питання?", RATE_PHRASE)
    out["p_r3_intonation"] = ("З якою інтонацією читати речення?", RATE_PHRASE)
    out["p_r3_pause"] = ("Після якого слова коротка пауза?", RATE_PHRASE)
    out["p_r3_stress"] = ("Який голосний у слові наголошений?", RATE_PHRASE)
    out["p_frac_frac"] = ("Яка частина фігури зафарбована?", RATE_PHRASE)
    out["p_frac_total"] = ("На скільки рівних частин поділено фігуру?", RATE_PHRASE)
    out["p_frac_shaded"] = ("Скільки частин зафарбовано?", RATE_PHRASE)
    out["p_frac_of"] = ("Знайди частину від числа.", RATE_PHRASE)
    out["p_frac_whole"] = ("Знайди число за його частиною.", RATE_PHRASE)
    out["p_chart_value"] = ("Подивися на діаграму й знайди потрібне значення.", RATE_PHRASE)
    out["p_chart_extreme"] = ("Подивися на діаграму. Який стовпчик найвищий або найнижчий?", RATE_PHRASE)
    out["p_chart_diff"] = ("Порівняй два стовпчики діаграми. На скільки одне число більше за інше?", RATE_PHRASE)
    out["p_chart_sum"] = ("Подивися на діаграму й знайди суму двох стовпчиків.", RATE_PHRASE)
    out["p_chart_pairs"] = ("Яка пара стовпчиків разом вища?", RATE_PHRASE)
    out["p_chart_ratio"] = ("Порівняй два стовпчики. У скільки разів одне число більше за інше?", RATE_PHRASE)
    out["p_chart_match"] = ("Яка діаграма відповідає таблиці?", RATE_PHRASE)
    out["p_wp_related"] = ("Яке слово споріднене?", RATE_PHRASE)
    out["p_wp_root"] = ("Знайди корінь слова.", RATE_PHRASE)
    out["p_wp_parts"] = ("Що це за частина слова?", RATE_PHRASE)
    out["p_wp_zs"] = ("Яку букву вставити: з чи с?", RATE_PHRASE)
    out["p_wp_spell"] = ("Яке слово написано правильно?", RATE_PHRASE)
    out["p_wp_prepri"] = ("Пре чи при? Яку букву вставити?", RATE_PHRASE)
    out["p_wp_suffix"] = ("Утвори прикметник від слова.", RATE_PHRASE)
    out["p_bign_place"] = ("Скільки всього тисяч у цьому числі?", RATE_PHRASE)
    out["p_bign_write"] = ("Запиши число цифрами.", RATE_PHRASE)
    out["p_bign_cmp"] = ("Порівняй числа. Який знак треба поставити?", RATE_PHRASE)
    out["p_bign_extreme"] = ("Яке з трьох чисел найбільше або найменше?", RATE_PHRASE)
    out["p_bign_unit"] = ("Переведи у менші одиниці.", RATE_PHRASE)
    out["p_bign_century"] = ("Яке це століття?", RATE_PHRASE)
    out["p_wops_mul1"] = ("Помнож у стовпчик. Яка відповідь?", RATE_PHRASE)
    out["p_wops_div1"] = ("Поділи письмово. Яка відповідь?", RATE_PHRASE)
    out["p_wops_mul2"] = ("Помнож на двоцифрове число. Яка відповідь?", RATE_PHRASE)
    out["p_wops_div2"] = ("Поділи на двоцифрове число. Яка відповідь?", RATE_PHRASE)
    out["p_eq4_first"] = ("Яка дія виконується першою?", RATE_PHRASE)
    out["p_eq4_value"] = ("Знайди значення виразу.", RATE_PHRASE)
    out["p_eq4_comp"] = ("Розвʼяжи рівняння. Чому дорівнює ікс?", RATE_PHRASE)
    out["p_eq4_two"] = ("Розвʼяжи рівняння у дві дії. Чому дорівнює ікс?", RATE_PHRASE)
    out["p_eq4_check"] = ("Підстав числа в рівняння. Яке з них розвʼязок?", RATE_PHRASE)
    out["p_mot4_sp"] = ("Прочитай задачу. Швидкість, час і відстань.", RATE_PHRASE)
    out["p_mot4_move"] = ("Прочитай задачу про рух назустріч або в протилежні боки.", RATE_PHRASE)
    out["p_mot4_work"] = ("Прочитай задачу про роботу або вартість.", RATE_PHRASE)
    out["p_geo4_angle"] = ("Який це кут: прямий, гострий чи тупий?", RATE_PHRASE)
    out["p_geo4_which"] = ("Який з кутів потрібного виду?", RATE_PHRASE)
    out["p_geo4_symyn"] = ("Чи має ця фігура вісь симетрії?", RATE_PHRASE)
    out["p_geo4_axis"] = ("Де проходить вісь симетрії фігури?", RATE_PHRASE)
    out["p_geo4_solid"] = ("Як називається це геометричне тіло?", RATE_PHRASE)
    out["p_geo4_sq"] = ("Знайди сторону квадрата за його периметром.", RATE_PHRASE)
    out["p_geo4_rect"] = ("Знайди сторону прямокутника за його площею.", RATE_PHRASE)
    out["p_geo4_grid"] = ("Який прямокутник має такі сторони?", RATE_PHRASE)
    out["p_c4_noun"] = ("Постав слово в потрібну форму за питанням.", RATE_PHRASE)
    out["p_c4_instr"] = ("Постав слово в потрібну форму: з ким? чим?", RATE_PHRASE)
    out["p_c4_alt"] = ("Постав слово в потрібну форму.", RATE_PHRASE)
    out["p_c4_adj"] = ("Узгодь прикметник з іменником.", RATE_PHRASE)
    out["p_v4_person"] = ("Яка особа і число у виділеного дієслова?", RATE_PHRASE)
    out["p_v4_refl"] = ("Вибери правильне слово.", RATE_PHRASE)
    out["p_v4_pron"] = ("Яким займенником замінити виділене слово?", RATE_PHRASE)
    out["p_v4_adv"] = ("Яке слово відповідає на питання як? де? коли?", RATE_PHRASE)
    out["p_t4_comma"] = ("Де правильно поставлено коми?", RATE_PHRASE)
    out["p_t4_links"] = ("Чим замінити повтор у другому реченні?", RATE_PHRASE)
    out["p_t4_idea"] = ("Прочитай текст. Яка головна думка?", RATE_PHRASE)
    out["p_t4_hero"] = ("Прочитай текст і дай відповідь.", RATE_PHRASE)
    out["p_t4_after"] = ("Прочитай текст. Що сталося далі?", RATE_PHRASE)
    out["p_t4_plan"] = ("Розклади пункти плану по порядку.", RATE_PHRASE)
    out["p_w4_phr"] = ("Що означає цей вислів?", RATE_PHRASE)
    out["p_w4_alpha"] = ("Розстав слова за алфавітом.", RATE_PHRASE)
    out["p_w4_num"] = ("Числівник кількісний чи порядковий?", RATE_PHRASE)
    out["p_w4_time"] = ("Котра це година?", RATE_PHRASE)
    out["p_w4_degree"] = ("Вибери правильну форму прикметника.", RATE_PHRASE)
    out["p_rib_short"] = ("Яка стрічка найкоротша?", RATE_PHRASE)
    # Десятки й одиниці, 1 клас (11.10)
    out["p_to_build"] = ("Яке це число?", RATE_PHRASE)
    out["p_to_compare"] = ("Яке число більше?", RATE_PHRASE)
    # Числовий ряд, 1 клас (11.10)
    out["p_nl_gap"] = ("Яке число пропущено?", RATE_PHRASE)
    out["p_nl_order"] = ("Котрий за рахунком?", RATE_PHRASE)
    out["p_nl_parity"] = ("Парне чи непарне?", RATE_PHRASE)
    # «Котрий / котра / котре за рахунком <звірятко>?» — з іменем, узгоджено з родом
    nsrc = (ROOT / "src" / "games" / "number-line" / "index.tsx").read_text(encoding="utf-8")
    which = {"m": "Котрий", "f": "Котра", "n": "Котре"}
    for aid, name, g in re.findall(r"\{ id: '(\w+)', name: '([^']+)', g: '([mfn])' \}", nsrc):
        out[f"q_order_{aid}"] = (f"{which[g]} за рахунком {name}?", RATE_PHRASE)
    # Склад числа, 1 клас (11.10)
    out["p_parts_hidden"] = ("Скільки сховалось?", RATE_PHRASE)
    out["p_parts_pair"] = ("Що разом дає", RATE_PHRASE)
    out["p_parts_missing"] = ("Яке число пропущено?", RATE_PHRASE)
    out["n_10"] = ("Десять.", RATE_NAME)
    out["p_draw_seg"] = ("Накресли відрізок", RATE_PHRASE)
    for n, w in ((2, "два сантиметри"), (3, "три сантиметри"), (4, "чотири сантиметри"), (5, "пʼять сантиметрів"),
                 (6, "шість сантиметрів"), (7, "сім сантиметрів"), (8, "вісім сантиметрів")):
        out[f"cm_{n}"] = (f"{w}.", RATE_NAME)
    # Англійська стежка Острова Слів (11.10): фрази українською, слова — англійським голосом (ключ en_…)
    out["p_en_find"] = ("Послухай і знайди!", RATE_PHRASE)
    out["p_en_new"] = ("Нове слово!", RATE_PHRASE)
    out["p_en_know"] = ("Ти вже знаєш ці слова!", RATE_PHRASE)
    out["p_en_build"] = ("Склади слово!", RATE_PHRASE)
    esrc = (ROOT / "src" / "games" / "en-topics" / "words.ts").read_text(encoding="utf-8")
    for w in re.findall(r"W\('([^']+)', '", esrc):
        out[f"en_w_{w}"] = (f"{w.capitalize()}.", EN_RATE)
    return out


# Винятки (09.10.2026, прослухав Тарас): український голос читає окрему «И» як «І»,
# а знак «ы» вимовити відмовляється. Назва «И» — звук «ы» іншим голосом (вибір Тараса, варіант K);
# знайомство з «И» — без окремої букви, через слово.
OVERRIDES: dict[str, tuple[str, str, str]] = {
    "n_И": ("ru-RU-SvetlanaNeural", "Ы.", RATE_NAME),
    "l_И": (VOICE, "Ця буква звучить у слові кит. Кит.", RATE_PHRASE),
}


def trim_tail(path: Path) -> None:
    """Хвіст тиші edge-tts (~1.1 с) обрізаємо до 0.15 с: інакше між «Знайди цифру» і «пʼять»
    виходить півтори секунди (Тарас 10.10: «скоротити вдвічі»). Повторний прогін нічого не змінює."""
    tmp = path.with_suffix(".tmp.mp3")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), "-af",
         "areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.15,areverse",
         "-b:a", "48k", str(tmp)],
        check=True,
    )
    tmp.replace(path)


def kateryna(text: str, rate: str, path: Path) -> None:
    """Українська — голосом «Катерина Потапенко» (StyleTTS2 на ASUS ROG, той самий, що основний у NES;
    вибір Тараса 27.12). Походження голосу невідоме: лише для своєї родини, не для продажу."""
    body = json.dumps({"model": "multi", "input": text, "voice": "Катерина Потапенко",
                       "response_format": "mp3", "speed": 0.8 if rate == RATE_NAME else 0.9}).encode()
    url = os.environ.get("ROG_TTS_URL", "http://100.125.33.52:8890") + "/v1/audio/speech"
    req = urllib.request.Request(url, data=body, headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        path.write_bytes(r.read())


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for key, (text, rate) in items().items():
        path = OUT / f"{key}.mp3"
        if path.exists():
            continue
        voice = EN_VOICE if key.startswith("en_") else VOICE
        if key in OVERRIDES:
            voice, text, rate = OVERRIDES[key]
        if voice == VOICE:
            kateryna(text, rate, path)
        else:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
        trim_tail(path)
        print("ok", key)
    keys = sorted(p.stem for p in OUT.glob("*.mp3"))
    body = ",\n".join(f"  '{k}'" for k in keys)
    MANIFEST.write_text(
        "/**\n"
        " * Перелік готових аудіофайлів у `public/audio/uk/` (без розширення).\n"
        " * Генерується scripts/gen-uk-audio.py — руками не правити.\n"
        " */\n"
        f"export const UK_AUDIO_FILES: ReadonlySet<string> = new Set<string>([\n{body},\n]);\n",
        encoding="utf-8",
    )
    print(f"{len(keys)} files, manifest updated")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--trim-all" in sys.argv:
        for f in sorted(OUT.glob("*.mp3")):
            trim_tail(f)
        print("trimmed all")
    asyncio.run(main())
