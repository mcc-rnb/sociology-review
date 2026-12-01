#!/usr/bin/env python3
"""Build a private, chapter-scoped knowledge file from user-owned course materials.

The OCR directory is optional and may contain text from the 2008 first edition.
It is always labelled as supplementary old-edition material, never as fifth-edition text.
"""
import argparse
import json
import re
from pathlib import Path

COURSE_SLIDES = {1: [2], 2: [3], 3: [4], 4: [5, 6], 5: [7], 6: [8], 7: [9], 8: [10], 9: [11], 10: [12]}
# Inclusive printed-page ranges in the 2008 reference edition. PDF page = printed page + 8.
REFERENCE_MAP = {
    1: [(1, 16)],
    2: [(17, 31)],
    3: [(17, 31)],
    4: [(69, 92)],
    5: [(93, 114), (145, 164)],
    6: [(32, 68)],
    7: [],
    8: [],
    9: [],
    10: [(165, 204)],
}

def read_courseware(path):
    text = Path(path).read_text()
    parts = re.split(r'\n===== 幻灯片 (\d+) =====\n', text)
    slides = {}
    for i in range(1, len(parts), 2):
        slides[int(parts[i])] = parts[i + 1].strip()
    result = {}
    for ch, numbers in COURSE_SLIDES.items():
        content = '\n\n'.join(slides.get(n, '') for n in numbers).strip()
        if not content:
            raise ValueError(f'Missing courseware for chapter {ch}')
        result[ch] = content
    return result

def clean_ocr(text):
    text = text.replace('\x0c', '\n').replace('\r', '')
    lines = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            lines.append('')
            continue
        # Remove common running heads and isolated page numbers, retaining substantive text.
        if re.fullmatch(r'\d{1,3}\s*[”"]?\s*社会调查原理与方法', line):
            continue
        if re.fullmatch(r'[·.\-—\s]*\d{1,3}[·.\-—\s]*', line):
            continue
        lines.append(line)
    text = re.sub(r'\n{3,}', '\n\n', '\n'.join(lines))
    return text.strip()

def build(args):
    course = read_courseware(args.courseware)
    source = json.loads(Path(args.questions).read_text())
    chapters = []
    for meta in source['chapters']:
        ch = meta['no']
        ref_chunks = []
        for start, end in REFERENCE_MAP.get(ch, []):
            for printed in range(start, end + 1):
                pdf_page = printed + 8
                if not args.ocr_dir:
                    continue
                p = Path(args.ocr_dir) / f'page-{pdf_page:03}.txt'
                if not p.exists():
                    continue
                text = clean_ocr(p.read_text())
                if len(text) < 100:
                    continue
                ref_chunks.append({
                    'id': f'OLD1_P{pdf_page:03}',
                    'label': f'2008年第一版补充参考 · PDF第{pdf_page}页（书页约第{printed}页）',
                    'pdfPage': pdf_page,
                    'printedPage': printed,
                    'text': text[:3200]
                })
        chapters.append({
            'ch': ch,
            'name': meta['name'],
            'courseRef': f'COURSE_CH_{ch}',
            'courseText': course[ch],
            'referenceChunks': ref_chunks,
        })
    output = {
        'meta': {
            'version': 1,
            'courseBasis': '用户提供的课程复习PPT与配套141题',
            'editionNotice': '第五版全文未提供；公开目录仅用于核对书目信息，不作为正文知识。',
            'referenceNotice': 'OCR资料来自用户提供的2008年第一版，仅作重合知识点补充，章节不可直接对应。',
            'excludedChapter': 11,
        },
        'chapters': chapters,
        'questions': source['items'],
    }
    Path(args.output).write_text(json.dumps(output, ensure_ascii=False, indent=2))
    print('Chapters:', len(chapters))
    print('Questions:', len(source['items']))
    print('Reference chunks:', sum(len(x['referenceChunks']) for x in chapters))
    print('Output:', args.output)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--courseware', required=True)
    parser.add_argument('--questions', required=True)
    parser.add_argument('--ocr-dir')
    parser.add_argument('--output', required=True)
    build(parser.parse_args())
