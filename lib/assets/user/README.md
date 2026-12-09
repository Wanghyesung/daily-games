# 혜성 리소스 (lib/assets/user)

새벽 제작은 이 폴더의 리소스를 공용 에셋(kenney · quaternius)보다 먼저 쓴다.

- 넣는 법: 쇼룸 리소스 페이지 '내 리소스 넣기' (https://wanghyesung.github.io/daily-games/resources.html#upload)
  - 이슈로: 에셋 이슈에 파일(여러 개면 zip)을 붙이면 `inbox.yml` 이 `<묶음 이름>/` 에 풀고 `info.md` 를 쓴다.
  - 저장소에 바로: 이 폴더에 `<묶음 이름>/` 폴더째 올린다. `info.md` 를 같이 넣으면 설명 · 라이선스가 목록에 붙는다.
- 폴더 없이 이 폴더에 바로 둔 파일은 묶음 `user` 하나로 본다.
- 쓰는 형식: .glb · .gltf(+ .bin · 텍스처) · .png · .jpg · .webp · .ogg · .mp3 · .wav. 파일 하나 25MB 까지(웹 업로드 한도).
- 목록(`LIST.md` · `../INDEX.md` · `../catalog.json`)은 `node tools/assets-index.mjs` 가 만든다. 손으로 고치지 않는다.

`info.md` 형식:

```
# <묶음 이름>

<무엇인가 — 한 줄 설명>

- 출처 · 라이선스: 직접 제작 | CC0 — <주소> | CC-BY — <만든 사람>
- 쓰는 법: <크기 · 앞 방향 · 애니 이름>
```
