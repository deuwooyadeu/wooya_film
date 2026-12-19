# wooya film 📸

@wooya_film 이 만든 셀프 포토부스 웹앱이에요. 아이폰·아이패드 사파리에서 열고 "홈 화면에 추가"하면 앱처럼 쓸 수 있어요.

- 테마 8개 · 1컷 / 2컷 / 4컷(세로 띠·2×2)
- 찍기 전에 프레임 고르기 → 촬영 → 색감·배경 → 문구·날짜 넣고 저장
- 사람 오려내기, 피부·잡티 보정, 색감은 모두 기기 안에서 처리돼요 (사진은 어디로도 보내지 않아요)

## 사용한 오픈소스 · 자료
- 사람 오려내기: [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting) (GPL-3.0) — 모델 사본: `assets/rvm/`
- 고화질 사람 오려내기: [ormbg](https://huggingface.co/schirrmacher/ormbg) (Apache-2.0, ONNX 사본: onnx-community/ormbg-ONNX) — [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT)으로 실행
- 얼굴 위치·사람 영역: [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache-2.0)
- 실행 엔진: [TensorFlow.js](https://github.com/tensorflow/tfjs) (Apache-2.0)
- 필름 색감표: RawTherapee Film Simulation Collection — Pat David, Pavlov Dmitry, Michael Ezra (CC BY-SA 4.0), [cedeber/hald-clut](https://github.com/cedeber/hald-clut) — 색감표 사본: `assets/lut/` (원본 그대로, 이름만 바꿈)
- 피부 보정 방식 참고: [gpupixel](https://github.com/pixpark/gpupixel) (Apache-2.0)
- 글꼴: Google Fonts (SIL Open Font License)
