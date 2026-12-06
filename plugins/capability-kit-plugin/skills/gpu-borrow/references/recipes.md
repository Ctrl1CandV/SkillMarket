# 在 Colab 上能做什么：做法参考

资料整理于 2026-12-06，来自各项目官方文档、Colab FAQ 和社区实测（出处附在每节末尾）。**除第一节 Blender 外，这些做法都还没有在本插件实跑过**：第一次用时先拿最小样本（一帧、一段、一步）在小卡上试通，再放大。版本号、包名和显存需求变化很快，动手前看对应项目的 README。

通用写法：

- 远端是 Linux，默认工作目录 `/content`，预装了 PyTorch 和较新的 CUDA。缺系统库时用 `apt-get install -y`。
- 把安装、下载权重、运行、打包写进一个脚本，用 `colab run` 或命名会话的 `exec -f` 跑；shell 命令按 [SKILL.md](../SKILL.md#运行和收尾) 的写法用 `ssh -- CMD` 或 `!` / `%%bash`。
- 输出统一写到 `/content/out/`，结束前打包成一个压缩包，再 `download` 到项目的 `colab-out/`。
- 几十 GB 的权重直接下载到远端磁盘，不要放进 Drive：Drive 在文件多、读得碎时会报 I/O 错误。
- 长时间没有输出的步骤（下载权重、编译、渲染单帧）要调大 `--timeout` 或设 `0`，或让脚本定期打印进度。

## 一、Blender Cycles 渲染

- **适合**：本机没有 NVIDIA 卡，或者要高采样、高分辨率、几百帧的成片渲染。（本节是全文唯一在本插件实跑过的做法。）video-craft 走 Cycles 的镜头可以在本机做好 `.blend`，再交给 Colab 渲染。
- **选卡**：T4、L4、G4 有光追核心，用 OptiX；A100、H100 没有光追核心，用 CUDA。一般场景 L4 就够，重场景、大纹理用 G4。
- **准备**：本机先把外部资源打包进 `.blend`（File → External Data → Pack Resources），记下 Blender 版本。远端下载同一大版本的官方 Linux 包（`https://download.blender.org/release/` 下的 `linux-x64.tar.xz`），解压后直接运行。先用 `ldd` 查有没有缺的库；2026-12-06 在 Colab 默认镜像上跑 Blender 4.5.17 LTS 时一个都不缺，不用 `apt-get`。真缺时常见的是 `libxi6 libxkbcommon0 libsm6 libxxf86vm1 libxrender1 libgl1`。
- **运行**：

  ```text
  blender -b /content/scene.blend -E CYCLES -o /content/out/frame_#### -s 1 -e 240 -a -- --cycles-device OPTIX
  ```

  或在 `--python` 脚本里设 `prefs.compute_device_type = 'OPTIX'`、`get_devices()`，只把 `dev.type == 'OPTIX'` 的设备设为 `use = True`（同一张卡会同时列出 CUDA 和 OPTIX 两条），再设 `scene.cycles.device = 'GPU'`。2026-12-06 实测：L4、1280×720、128 采样、OptiX，一帧约 7 秒。
- **坑**：先渲一帧核对设备确实是 GPU（日志里有设备名）、时间和画面，再渲整段；帧序列分批下载。用多个账号拼渲染农场违反条款。
- 出处：<https://docs.blender.org/manual/en/latest/render/cycles/gpu_rendering.html>

## 二、生图：ComfyUI 或 diffusers，无界面运行

- **适合**：本机显存跑不了 FLUX 完整版、SDXL 加多个 LoRA、或要成批出图。
- **选卡**：SD 1.5 用 T4；SDXL、FLUX 量化版用 L4；FLUX 完整精度或多模型同时加载用 G4 或 A100。
- **做法**：最省事的是 diffusers 写一个 Python 脚本直接出图。要复用 ComfyUI 工作流时：克隆 ComfyUI、`pip install -r requirements.txt`、把权重下载到 `models/`；后台启动 `python main.py --listen 127.0.0.1 --port 8188`，把**API 格式**的工作流 JSON（不是界面导出的那种）POST 到 `/prompt`，轮询 `/history/<id>`，从 `/view` 取图；也可用 comfy-cli 的 `comfy run --workflow wf_api.json --wait`。
- **坑**：免费档或余额为零时，禁止主要通过网页界面使用，所以不要开着 ComfyUI 网页、更不要开公网隧道；监听 `127.0.0.1` 由脚本调用即可。真人换脸、仿冒任何档位都禁止。imagecraft 的提示词、核对和记录规则照样适用。
- 出处：<https://docs.comfy.org/comfy-cli/getting-started>、<https://research.google.com/colaboratory/faq.html>

## 三、开源视频生成

- **适合**：clipgen 的 Gemini 路线不合适（预算、内容、需要本地可控的模型）时，生成短镜头或图生视频。
- **选卡与模型**（以各模型 README 为准）：Wan2.2 TI2V-5B 约 24 GB（L4 加卸载或 G4）；Wan2.2 A14B 要 80 GB 以上（A100-80、H100、G4）；HunyuanVideo-1.5 开卸载和 VAE 分块时 720p 峰值约 14 GB；LTX-2 蒸馏 FP8 至少 32 GB，完整流程 80 GB 以上。
- **做法**：克隆官方仓库，按 README 装依赖，`huggingface-cli download` 拉权重到远端磁盘，用仓库的生成脚本出片。例：

  ```text
  python generate.py --task ti2v-5B --size 1280*704 --ckpt_dir ./Wan2.2-TI2V-5B --offload_model True --convert_model_dtype --t5_cpu
  ```
- **坑**：权重几十 GB，下载占时间也占计算单元，先估算；先出最短、最低分辨率的一条看效果。
- 出处：<https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B>、<https://huggingface.co/tencent/HunyuanVideo-1.5>、<https://ltx.io/blog/run-video-generation-model-locally>

## 四、微调与训练

- **大语言模型 LoRA / QLoRA**：Unsloth（`pip install unsloth`）加 TRL 的 `SFTTrainer`；4 bit 加载的 14B 左右模型在 T4 上能跑，更大的用 L4、A100。训练完 `save_pretrained_merged` 或导出 GGUF，下载回本机。出处：<https://unsloth.ai/docs/get-started/install/google-colab>
- **图像 LoRA**：ostris ai-toolkit（`python run.py config/<配置>.yaml`），示例配置按 24 GB 写，用 L4 或更大的卡；训练中途采样在 Colab 上慢，可以关掉，训完再测。出处：<https://github.com/ostris/ai-toolkit>
- **自己的研究代码、超参搜索**：先 CPU 跑一步确认能启动，再上卡。实验设计和记录交给 grad-companion 的 experiment-design、run-provenance（装了才用）。
- **坑**：每 N 步存检查点到 `/content/out/` 并分批下载，脚本要能从检查点续跑；一般会话最长约 12 小时，Pro+ 和 Ultra 的连续执行可到 24 小时。

## 五、语音与音乐

- **批量转写、字幕**：faster-whisper 或 WhisperX 的 large-v3，T4 就够（`compute_type="float16"`，显存紧时改 `int8`），几小时音频几分钟到十几分钟转完；说话人分离要 Hugging Face token。出处：<https://github.com/m-bain/whisperx>
- **语音合成与克隆**：Chatterbox、F5-TTS、XTTS 等在 T4、L4 上能跑；克隆只用用户本人或已获授权的声音，克隆他人声音可能落入深度伪造的禁止范围。出处：<https://github.com/resemble-ai/chatterbox>
- **音乐生成**：ACE-Step 1.5 开卸载约 12 GB 起，建议 20 GB 以上（L4）。生成的曲子按 soundgen 的规则核对和标注。出处：<https://github.com/ACE-Step/ACE-Step-1.5>

## 六、超分、插帧、抠图

- **超分**：Real-ESRGAN（`python inference_realesrgan.py -n RealESRGAN_x4plus -i in -o out`）。新版 torchvision 删掉了 `functional_tensor`，basicsr 会报导入错误，把 `basicsr/data/degradations.py` 里的导入改成 `functional`。出处：<https://github.com/XPixelGroup/BasicSR/pull/650>
- **视频**：ffmpeg 拆帧 → 逐帧处理 → 合回并带上原音轨。插帧可用 RIFE 一类模型（未核对具体命令）。
- **抠图、去背景**：`pip install "rembg[gpu]"`，`rembg p -m birefnet-general in/ out/`；onnxruntime-gpu 要和远端 CUDA 版本匹配。T4 就够。出处：<https://github.com/danielgatis/rembg>

## 七、3D

- **高斯泼溅、NeRF**：nerfstudio 加 gsplat，`ns-train splatfacto --data <处理后的目录>`，T4、L4 能跑；`ns-process-data` 需要 COLMAP，在 Colab 上难装，可在本机先做好相机位姿再上传。Colab 上的网页查看器连不上，训完用 `ns-export gaussian-splat` 导出后下载，在本机看。出处：<https://docs.nerf.studio/nerfology/methods/splat.html>
- **单图生成 3D**：Hunyuan3D-2.1 形状约 10 GB、贴图约 21 GB（L4 或更大）；TRELLIS.2 至少 24 GB，官方在 A100、H100 上验证。出处：<https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1>、<https://huggingface.co/microsoft/TRELLIS.2-4B>

## 八、数据与科研计算

- **pandas、scikit-learn 加速**：Colab 预装 RAPIDS。脚本用 `python -m cudf.pandas script.py`，笔记本里用 `%load_ext cudf.pandas`、`%load_ext cuml.accel`，代码不用改。出处：<https://docs.nvidia.com/datascience/deployment/latest/platforms/colab/>
- **大模型批量推理和评测**：vLLM 的 `LLM(...).generate(prompts)`。最新版 wheel 可能和远端 CUDA 不匹配（报缺 `libcudart`），按报错固定到匹配的版本。出处：<https://docs.vllm.ai/>
- **大规模向量化**：sentence-transformers 在 T4 上就很快，几千篇文档几秒。
- **蛋白质结构**：ColabFold（`colabfold_batch in.fasta out/`），默认使用公共 MSA 服务器。出处：<https://github.com/sokrypton/ColabFold>
- **TPU**：`--tpu v5e1`、`v6e1` 只对 JAX 或 PyTorch/XLA 代码有意义，普通 PyTorch 代码用 GPU。

## 九、别的接入方式（本插件未接入）

- **Colab MCP 服务器**（`googlecolab/colab-mcp`）：让代理操作一个已在浏览器打开的笔记本，增删和运行单元格。适合用户想在笔记本里看着代理干活的时候。出处：<https://github.com/googlecolab/colab-mcp>
- **Colab 远程 MCP 端点**：通过 Google Cloud 的 MCP 创建运行时、执行代码、查订阅，需要先在 Cloud 项目里开通和认证。出处：<https://developers.google.com/colab/api/reference/mcp>
- 这两条都还没在这里试过。命令行一次性作业仍优先用 CLI。
