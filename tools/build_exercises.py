"""Build exercises.js on macOS: python3 tools/build_exercises.py DIRECTORY [--check]."""
import argparse
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CHAPTERS = ['导论'] + ['第' + n + '章' for n in '一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七'.split()]
TYPES = ['单选', '多选', '填空', '判断', '简答', '论述']
LETTERS = 'ABCDEF'
# (chapter, type, position in section): (expected source key, revised key, explanation)
REVISIONS = {
    (0, '多选', 6): ('', 'ABCD', '原题缺答案。导论列出基本方略的覆盖范围，十九大精神解读也将其概括为实现奋斗目标的“路线图”和“方法论”。'),
    (0, '填空', 4): ('中国共产党领导', '中国共产党', '原答多出“领导”二字。导论“十个明确”指出，中国共产党是最高政治领导力量。'),
    (1, '多选', 1): ('ABCDE', 'ABCDEF', '原卷重复使用 C，六项按顺序改标 A 至 F。第一章从六个时间跨度回顾了中国特色社会主义的由来。'),
    (4, '多选', 4): ('ABCD', 'ABC', '原答误含 D。第四章明确指出，不能简单以国内生产总值增长率论英雄。'),
    (8, '多选', 14): ('', 'ABCDE', '原题缺答案。第八章列出的统一战线工作范围包括这五组人员。'),
    (14, '判断', 4): ('正确', '错误', '原答为“正确”。第十四章将这句话列为改革领导指挥体制的总原则，题干把原则与改革总体目标混为一谈。'),
    (17, '多选', 16): ('', 'ABCDE', '原题缺答案。第十七章“时刻保持解决大党独有难题的清醒和坚定”逐项列出了这些要求。'),
}
NOTES = {
    (1, '填空', 3): '此题按全面建成小康社会前的表述作答。新阶段对应的是“全面建设社会主义现代化国家”。',
    (2, '多选', 2): '原题将 D 也列入答案。B、C 说明总任务和战略安排，D 解释中国梦与民族复兴的关系，题干已据此明确范围。',
    (3, '单选', 5): '第三章的准确表述为“根本领导制度”。已修正原题中重复的“制度”二字。',
    (11, '单选', 6): '原卷 C 项文字残缺，已替换为干扰项。参考答案 A 保持不变。',
    (15, '单选', 10): '本题时间限定为原卷编写时的 2023 年 10 月。',
    (17, '单选', 9): '第一个答案提出于 1945 年延安窑洞对，原题“新中国成立以来”的时间限定有误。',
}
# Literal phrases from this site's edition, used for direct links after grading.
EVIDENCE = {
    (0, '多选', 6): '构成了新时代坚持和发展中国特色社会主义的基本方略',
    (0, '填空', 4): '中国共产党是最高政治领导力量',
    (1, '多选', 1): '在近代以来中华民族由衰到盛180多年的历史进程中得来的',
    (4, '多选', 4): '不能简单以国内生产总值增长率论英雄',
    (8, '多选', 14): '统一战线工作范围包括',
    (14, '判断', 4): '军委管总、战区主战、军种主建的总原则',
    (17, '多选', 16): '以清醒的自觉、持续的定力破解难题',
}


def check(condition, context):
    if not condition:
        raise ValueError(context)


def tidy(s):
    s = re.sub(r'\s+', '', s).replace('。。', '。').replace('。.', '。').replace('.。', '。')
    s = re.sub(r'(?<=[\u4e00-\u9fff）])\.(?!\d)', '。', s)
    s = s.replace(',', '，').replace(';', '；').replace('?', '？')
    for typo, fix in [('培养入才', '培养人才'), ('法治是是', '法治是'), ('範权', '霸权'),
                      ('全程人民民主', '全过程人民民主'), ('康续绵延', '赓续绵延'), ('互利共嬴', '互利共赢'),
                      ('核心内容时', '核心内容是'), ('坚持和加强的全面领导', '坚持和加强党的全面领导'),
                      ('正确的原则要。', '正确的原则要求。'), ('开创造', '开创者'), ('“魂。', '“魂”。'),
                      ('“两个结合的光辉', '“两个结合”的光辉'), ('，的人民军队', '的人民军队')]:
        s = s.replace(typo, fix)
    return re.sub(r'[（(][)）]', '（　）', s)


def blocks(section, ch, kind):
    # A few printed numbers have missing punctuation. 8/判断 starts with five unnumbered items.
    if ch == 8 and kind == '判断':
        for n in range(1, 6):
            section = re.sub(r'(?m)^(?!\d|答案)(.+)', str(n) + r'.\1', section, count=1)
    if kind == '论述' and not section.startswith('1'):
        section = '1.' + section
    parts = re.split(r'(?m)^ *\.?(\d+)(?:[.、．]|(?=健全党的|改革开放只有|要坚持|为什么说)) *', section)
    check(not parts[0] and len(parts) > 1, (ch, kind, parts[0][:50]))
    numbers = list(map(int, parts[1::2]))
    expected = list(range(1, len(numbers) + 1))
    if (ch, kind) == (14, '单选'):
        expected[10:] = [8, 9, 10]
    if (ch, kind) == (5, '判断'):
        expected[-1] = 10  # Original skips 9.
    check(numbers == expected, (ch, kind, numbers))
    return parts[2::2]


def parse(block, index):
    ch, kind, n = index
    fields = re.split(r'(?:正确)?答(?:案\s*(?:[：:;；]|(?=[A-F]))|[：:])', block)
    check(len(fields) <= 2, (index, fields))
    body = fields[0]
    answer = '\n'.join(tidy(line) for line in fields[-1].splitlines() if line.strip()) if len(fields) == 2 else ''
    item = {'note': NOTES[index]} if index in NOTES else {}
    if kind in ('单选', '多选'):
        if index == (4, '多选', 4):
            body = body.replace('以人民满意不满意', 'A.以人民满意不满意')
        fields = re.split(r'(?<![A-Z])([A-F])(?![A-Z])[.．、,，]?', body)
        labels = ''.join(fields[1::2])
        check(labels == ('ABCCDE' if index == (1, '多选', 1) else LETTERS[:len(labels)]), (index, labels))
        body = fields[0]
        options = [tidy(x).rstrip('，、') for x in fields[2::2]]
        if ch == 0 and kind == '单选' and n in (8, 9, 10):
            options = ['“' + x.strip('“”') + '”' for x in options]
            body = body.split('（')[0] + '（　）。'
        if index == (0, '多选', 8):
            options[0] = '中国具体实际'
        if index == (2, '多选', 2):
            body = '关于坚持和发展中国特色社会主义的总任务及中国梦，下列说法正确的是（　）。'
            options[1] = '总任务是实现社会主义现代化和中华民族伟大复兴'
            options[2] = options[2].removeprefix('实')
        if index == (3, '单选', 5):
            body = '党的领导制度是我国的（　）。'
            options[0] = '根本领导制度'
        if index == (7, '多选', 7):
            body = '关于建设教育强国，下列说法正确的是（　）。'
            options[0] = '是' + options[0]
        if index == (11, '单选', 6):
            options[1:3] = ['完善社会治理方式和提升治理能力', '建设现代化产业体系']
        if index == (15, '单选', 10):
            body = '2023 年 10 月，澳门、香港特别行政区行政长官分别是（　）。'
            options[2] = '何厚铧林郑月娥'
            options = [s[:3] + '、' + s[3:] for s in options]
        if index == (17, '单选', 9):
            body = body.replace('新中国成立以来，', '')
        check(4 <= len(options) <= 6 and all(options), (index, options))
        item['options'] = options
        answer = answer.rstrip('.。')
    if index in REVISIONS:
        prior, revised, note = REVISIONS[index]
        check(answer == prior, (index, answer))
        answer = revised
        item['note'] = note
        item['source'] = EVIDENCE[index]
    if 'options' in item:
        check(answer == ''.join(l for l in LETTERS[:len(options)] if l in answer), (index, answer))
        check((len(answer) == 1) == (kind == '单选'), (index, answer))
    if kind == '判断':
        check(answer in ('正确', '错误'), (index, answer))
        body = re.sub(r'[（(]\s*[）)]。?\s*$', '', body)
    if index == (1, '填空', 3):
        body = '在全面建成小康社会阶段，' + body
    title = tidy(body).lstrip('.')
    if kind == '填空':
        check(title.count('（　）') == len(answer.split('；')), (index, title, answer))
    check(title and answer, (index, title, answer))
    return dict(q=title, a=answer, **item)


def chapter(path, ch):
    raw = subprocess.check_output(['textutil', '-convert', 'txt', '-stdout', path], text=True)
    raw = '\n'.join(line.strip() for line in raw.splitlines()).replace('\u200b', '')
    raw = raw.split('PAGE')[0].strip().rstrip('_').strip()
    sections = re.split(r'(?m)^[一二三四五六][、.．](单项选择|多项选择|单选|多选|填空|判断|简答|论述)题[：:、]?$', raw)
    groups = []
    for t, section in zip(sections[1::2], sections[2::2]):
        kind = t.replace('项选择', '选')
        check(kind == TYPES[len(groups)], (ch, kind))
        groups.append([parse(block, (ch, kind, n)) for n, block in enumerate(blocks(section.strip(), ch, kind), 1)])
    check(len(groups) == (5 if ch == 17 else 6), ch)
    return groups


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    bank = []
    for ch, prefix in enumerate(CHAPTERS):
        path, = args.directory.glob(prefix + '*.doc')
        bank.append(chapter(path, ch))
    totals = [sum(len(groups[t]) for groups in bank if t < len(groups)) for t in range(6)]
    print(dict(zip(TYPES, totals)), sum(totals))
    check(totals == [216, 281, 108, 123, 49, 25], totals)
    check(sum('note' in q for groups in bank for group in groups for q in group) == len(REVISIONS) + len(NOTES), 'revision missing')
    book = json.JSONDecoder().raw_decode((ROOT / 'content.js').read_text().split('=', 1)[1])[0]
    for (ch, kind, n), phrase in EVIDENCE.items():
        check(phrase in re.sub('<[^>]+>', '', book[ch]['html']), (ch, kind, n, phrase))
    source = 'const exercises=[\n' + ',\n'.join(
        '[\n' + ',\n'.join('[\n' + ',\n'.join(json.dumps(q, ensure_ascii=False) for q in group)
                          + '\n]' for group in groups) + '\n]' for groups in bank) + '\n]\n'
    target = ROOT / 'exercises.js'
    if args.check:
        check(source == target.read_text(), 'exercises.js is out of date')
    else:
        target.write_text(source)


if __name__ == '__main__':
    main()
