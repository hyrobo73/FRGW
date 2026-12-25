# Created: 2026-12-19 22:21:55 KST
"""Convert all favorite restaurant CSV files into matching JSON files."""

import argparse
import csv
import json
from pathlib import Path

from convert_favorite_restaurants import ROOT, convert, read_csv


def main() -> None:
    parser = argparse.ArgumentParser(description="맛집 CSV 파일을 일괄 JSON 변환합니다.")
    parser.add_argument("--input-dir", type=Path, default=ROOT / "맛집정보", help="입력 CSV 디렉터리")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "src" / "data", help="출력 JSON 디렉터리")
    args = parser.parse_args()

    files = sorted(args.input_dir.glob("favorite_restaurants_*.csv"))
    if not files:
        parser.error(f"변환할 CSV 파일이 없습니다: {args.input_dir}")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    failures = []
    for path in files:
        output = args.output_dir / f"{path.stem}.json"
        city = path.stem.removeprefix("favorite_restaurants_")
        try:
            data = convert(read_csv(path), city, path.name)
            output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            print(f"{path.name} → {output.name}: {data['total']}개")
        except (OSError, UnicodeError, ValueError, csv.Error) as error:
            failures.append(path.name)
            print(f"변환 실패: {path.name}: {error}")

    if failures:
        parser.exit(1, f"{len(failures)}개 파일 변환에 실패했습니다.\n")
    print(f"총 {len(files)}개 파일을 변환했습니다.")


if __name__ == "__main__":
    main()

