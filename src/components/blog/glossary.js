// Curated glossary for the Kevin-on-Kria post, sourced from docs/GLOSSARY.md.
// Scoped to the acronyms a technical-but-not-FPGA reader will want defined on hover.
// Keyed by a short lowercase id used by <T id="..."> in the MDX.

const G = {
  fpga:
    "Field-Programmable Gate Array: a chip full of reconfigurable logic you wire into a custom digital circuit, instead of running software on a fixed CPU.",
  pl:
    "Programmable Logic: the FPGA (reconfigurable) half of the chip, where the custom circuits live. Used interchangeably with 'fabric'.",
  ps:
    "Processing System: the hard CPU side of the chip (the Arm A53 cores), as opposed to the PL fabric.",
  a53:
    "The quad-core Arm Cortex-A53 CPU on the KV260 (~1.33 GHz). The baseline the fabric is compared against, and the orchestrator when the CPU is in the loop.",
  fabric:
    "The FPGA's reconfigurable logic. Same thing as 'PL'. Where the whole model runs here.",
  kria:
    "Xilinx Kria KV260: the ~$250 dev board used here, built around a Zynq UltraScale+ MPSoC (CPU + FPGA fabric sharing one package and one DDR controller).",
  mpsoc:
    "Multi-Processor System-on-Chip: the Zynq UltraScale+ family, which puts the Arm CPUs (PS) and the FPGA fabric (PL) on one die sharing one DDR controller.",
  som:
    "System-on-Module: the plug-in compute module that the KV260 board is built around.",
  ddr:
    "The off-chip DRAM (the board's main memory), ~20 GB/s, shared by both the CPU and the fabric. This shared controller is 'the bandwidth wall'.",
  sram:
    "Static RAM: fast on-chip memory (BRAM and URAM here). Much higher bandwidth than off-chip DDR, but tiny by comparison (~3 MB total).",
  hbm:
    "High-Bandwidth Memory: the stacked DRAM bolted onto datacenter GPUs/accelerators. Fast (terabytes/s) but still off-chip, so weights must be streamed from it.",
  bram:
    "Block RAM: small, flexible on-chip SRAM blocks (~5 Mb total). Holds activations, scratch, and the KV cache here.",
  uram:
    "UltraRAM: the big, wide on-chip SRAM (~18 Mb, 64 blocks). Holds the resident INT4 weight image. Crucially, it is true dual-ported, which enables the two-cohort 'split-brain'.",
  dsp:
    "DSP48E2: the FPGA's dedicated hardware multiplier blocks (1248 on this chip). Each can pack two INT4-by-INT8 multiply-accumulates.",
  lut:
    "Look-Up Table: the FPGA's basic logic primitive. (Also used loosely for a precomputed math table, e.g. for GELU; context disambiguates.)",
  ff: "Flip-Flop: the FPGA's basic 1-bit storage primitive.",
  rtl:
    "Register-Transfer Level: the abstraction (and the SystemVerilog/Verilog code) used to describe the actual digital circuits.",
  axi:
    "The on-chip bus protocol family that connects the CPU to the fabric.",
  axilite:
    "AXI-Lite: the simple register interface the CPU pokes one transaction at a time. Fine for control, too slow to be in the per-token loop.",
  axidma:
    "AXI-DMA: the high-throughput streaming interface, used here to load the weights into URAM at boot.",
  mmio:
    "Memory-Mapped I/O: the CPU reads and writes the fabric's registers as if they were memory addresses, via the /dev/mem device on Linux.",
  devmem:
    "/dev/mem: the Linux device that lets a privileged process read/write physical memory directly, used here to poke the fabric's registers.",
  gemv:
    "General Matrix-Vector multiply. Generating one token at a time makes every linear layer a matrix-times-vector, which is the bulk of the work.",
  gemm: "General Matrix-Matrix multiply.",
  mac:
    "Multiply-ACcumulate: the one-multiply-one-add operation matrix multiplies are built from. The fundamental unit of compute here.",
  pe:
    "Processing Element (a 'lane'): one MAC unit. More lanes means more multiply-accumulates per clock cycle.",
  int4:
    "4-bit integers (16 levels). The weights are stored as INT4, which is what makes the model small enough to fit on-chip.",
  int8: "8-bit integers. The activations are INT8.",
  qat:
    "Quantisation-Aware Training: fine-tuning with the low-precision (INT4) maths simulated in the loop, so the model learns to tolerate it.",
  brevitas: "The PyTorch library used for the INT4 quantisation-aware training.",
  kv:
    "KV cache: the stored per-layer Keys and Values for every past token, so each new token only computes its own position instead of re-reading the whole context.",
  layernorm:
    "LayerNorm: normalises a vector to zero mean and unit variance, then applies a learned gain. A standard transformer building block.",
  gelu:
    "GELU: the smooth activation function inside the MLP. Implemented in fabric as a lookup table plus interpolation.",
  mlp:
    "The two-layer feed-forward network inside each transformer block (expand, activate, project back).",
  softmax:
    "Turns a row of scores into a probability distribution. The fiddliest non-linear to build in hardware, and the one that grows with context length.",
  argmax:
    "Picks the single highest-scoring option. Greedy decoding is just argmax over the output logits.",
  logits:
    "The model's raw output scores, one per possible next token, before they are turned into probabilities.",
  gumbel:
    "Gumbel-max trick: sampling from softmax(logit/T) is exactly argmax(logit + T*noise). It lets the existing argmax hardware do temperature sampling with no readback.",
  fsm:
    "Finite-State Machine: the hardware controller (the 'sequencer') that runs the entire per-token forward pass with zero CPU involvement.",
  sequencer:
    "The in-fabric state machine that drives the whole forward pass (embed, blocks, head, sample, append-KV, loop) autonomously. The thing that turns ~100 tok/s into ~10k.",
  lfsr:
    "Linear-Feedback Shift Register: a cheap hardware pseudo-random number generator, used here to seed in-fabric sampling.",
  toks:
    "Tokens per second. Tokens are characters here, so this is literally characters per second.",
  ttft:
    "Time To First Token: how long from hitting enter to the first character appearing. Dominated by prefill.",
  bitexact:
    "The hardware output matches the software reference to the last bit. The correctness bar before any speed number is trusted.",
  moe:
    "Mixture-of-Experts: a model that only activates a fraction of its parameters per token, doing less work rather than moving memory faster.",
  vivado: "Xilinx's FPGA design suite: synthesis, place, route, and bitstream generation.",
  iverilog:
    "Icarus Verilog: the open-source simulator used for the fast local correctness loop before the slow Vivado build.",
  sta:
    "Static Timing Analysis: the tool's conservative estimate of the fastest clock a design can run at. On this part it is pessimistic by 1.3x to 1.76x versus real silicon.",
  fmax: "The maximum clock frequency a design can actually run at.",
  wns:
    "Worst Negative Slack: the timing margin. Positive means the design meets timing at the target clock.",
  bitstream:
    "The compiled configuration file that programs the FPGA fabric, loaded onto the Kria at boot.",
  roofline:
    "The analytical plot of achievable throughput versus model size, showing where the on-chip advantage gives way to the DDR wall.",
  crossover:
    "The model size (~6.3M params, ~3 MB at INT4) where the weights stop fitting on-chip and spill to DDR, collapsing the fabric's advantage.",
  tailscale: "The mesh VPN used to reach the board, and the wired link from the serving box to the Kria.",
  tunnel:
    "Cloudflare Tunnel: exposes a service to the internet without a static IP or open ports, with TLS and a DDoS buffer in front.",
  worker:
    "Cloudflare Worker: code that runs at Cloudflare's edge. Used here for the stateless load dashboard, kept off the board on purpose.",
  systolic:
    "Systolic array: a grid of MAC units that stream data through in lockstep. The classic matrix-multiply-on-silicon structure.",
  operandpack:
    "Operand packing: fitting more than one multiply into a single DSP by placing two small operands side by side in its wide multiplier.",
  hls:
    "High-Level Synthesis: tools that compile C/C++ into hardware so you don't write Verilog by hand. This project has none; every block is RTL written directly, by me and by Claude Code, never compiled from C.",
  websocket:
    "A persistent two-way connection between browser and server, unlike ordinary HTTP's request-then-hang-up. What lets the chat stream characters live.",
  temperature:
    "Sampling knob that rescales the logits before a token is drawn: low values play it safe, high values take risks. Zero collapses to always picking the best token.",
  topk:
    "Top-k sampling: only the k most likely tokens are allowed into the draw, so the long tail of nonsense can never be picked.",
  greedy:
    "Decoding by always taking the single most likely next token. Deterministic and repeatable, which makes it ideal for bit-exact verification, and boring, which is why the chat samples instead.",
  autoregressive:
    "Generating one token at a time, each conditioned on everything before it. The reason typing a prompt forward is append-only work.",
  prefill:
    "Processing the whole prompt before the first output token can appear; usually the dominant share of a chatbot's time-to-first-token.",
  synthesis:
    "The compile step that turns RTL into a netlist of actual gates and FPGA primitives, before place-and-route.",
  vitis:
    "AMD/Xilinx's application development stack for their boards. The KV260's 'vision AI' demos run on it, mostly on the Arm cores rather than the fabric.",
  tinystories:
    "A synthetic corpus of about 2.1 million very simple children's stories, designed so that even tiny models can learn coherent English from it. The training data here.",
  lemmatise:
    "Reduce each word to its dictionary root ('saying' to 'say', 'words' to 'word'). The Keviniser lemmatises the corpus down to content words, about 30% fewer characters for the same story.",
  hdl:
    "Hardware Description Language (Verilog, VHDL): code that describes circuits rather than instructions to execute. This project is Verilog throughout.",
  // ---- GeForce2 LLM post (geforce2-llm). Ids above (fpga, kv, softmax, argmax, logits, gumbel, tunnel, mac,
  // temperature, greedy, bitexact, tinystories) are reused there too. ----
  cuda:
    "NVIDIA's general-purpose GPU programming platform, introduced in 2007 with the GeForce 8 series. The GeForce2 predates it by seven years.",
  shader:
    "A small program the GPU runs per vertex or per pixel. Programmable shaders arrived with the GeForce3 in 2001; the GeForce2's pipeline is fixed-function.",
  vram:
    "Video RAM: the graphics card's own memory. 32 MB of SDR SDRAM on this card, holding the weights, the working set and the screen.",
  agp:
    "Accelerated Graphics Port: the slot graphics cards used from 1997 until PCI Express took over in the mid-2000s. Electrically a faster superset of 33 MHz PCI.",
  pci:
    "Peripheral Component Interconnect: the 32-bit, 33 MHz parallel bus from the early 1990s. Every AGP card must also speak plain PCI, which is what the FPGA does here.",
  smps:
    "Switched-Mode Power Supply: a switching regulator (here a buck converter) that steps 12 V down efficiently, unlike a linear regulator that burns the difference as heat.",
  pcba:
    "Printed Circuit Board Assembly: the fab places and solders the parts for you, not just making the bare board.",
  bga:
    "Ball Grid Array: a chip package with a grid of solder balls underneath instead of legs. Dense, and hard to route out from on a board.",
  bom:
    "Bill of Materials: the list of every part on the board, with values and part numbers.",
  lcsc:
    "The parts distributor attached to JLCPCB. If a part is in LCSC's stock, JLC can fit it during assembly.",
  eda:
    "Electronic Design Automation: the software used to draw schematics and lay out circuit boards (KiCad, Altium and friends).",
  usbblaster:
    "Altera's (now Intel's) USB-to-JTAG programmer, built into the DE0-Nano. Good for loading the FPGA and poking it over JTAG, not for moving data fast.",
  bar:
    "Base Address Register: where a PCI device says how big its memory windows are, and the host says where to put them. BAR0 is the card's registers, BAR1 its VRAM.",
  vbios:
    "Video BIOS: the card's own firmware ROM. x86 code that a PC runs at boot to set the card's clocks and memory up and provide basic text and graphics modes.",
  post:
    "Power-On Self-Test: the start-up routine a PC's BIOS runs at boot. For a graphics card it means running the card's video BIOS, which brings up its clocks and memory controller.",
  realmode:
    "The 16-bit mode every x86 CPU starts in, as on the original IBM PC. Video BIOSes are written for it.",
  delayedtx:
    "PCI delayed transaction: a slow device answers 'retry', fetches the data in the background, and hands it over when the same request comes back. If the host takes too long to come back, the device may discard it.",
  x86emu:
    "A small x86 real-mode emulator from the X.Org (X11) server, written to run video BIOSes on non-x86 machines.",
  gpio:
    "General-Purpose Input/Output: a microcontroller's plain digital pins. On the Teensy, several pins share one port register, so one write sets them all at once.",
  retrace:
    "Vertical retrace (vblank): the short gap between frames while the display's beam goes back to the top. Old software polls a status port to wait for it.",
  doomgeneric:
    "A port of Doom designed to be easy to move to new platforms: you supply a handful of functions (draw a frame, read keys, get the time) and it does the rest.",
  wad:
    "'Where's All the Data': Doom's single file of levels, textures, sprites and sounds. The shareware doom1.wad has the first episode.",
  bsp:
    "Binary Space Partitioning: the tree Doom precomputes for each level, so it can walk the walls in front-to-back order without sorting.",
  texel:
    "Texture element: one pixel of a texture. Here, four 8-bit channels (R, G, B, A), so four weights per texel.",
  combiners:
    "NVIDIA's register combiners: the GeForce's fixed-function pixel maths. Configurable stages that multiply and add up to four inputs per pixel. Where every multiply in the model happens.",
  palette:
    "A paletted texture stores an 8-bit index per texel, looked up in a 256-entry colour table. Here the table holds a function (rsqrt, exp, SiLU), so the lookup computes it.",
  rendertarget:
    "The memory the GPU draws into. On this card it's just an address in VRAM, so the output of one pass can be the texture for the next.",
  rmsnorm:
    "Root-Mean-Square normalisation: rescales a vector by 1/sqrt(mean of squares), keeping activations in a sane range between layers.",
  silu:
    "Sigmoid Linear Unit, x·sigmoid(x): the smooth non-linearity in the model's feed-forward layers.",
  dword:
    "Double word: 32 bits. The unit the card's registers, commands and the link all work in.",
  tnl:
    "Hardware Transform and Lighting: the GeForce's fixed-function vertex unit, doing 4×4 floating-point matrix transforms and lighting per vertex.",
  dependentread:
    "Dependent texture read: using a value read from one texture as the address for another. The GeForce2 can't, so it can't look an embedding row up by token id.",
  dma:
    "Direct Memory Access: hardware that reads or writes memory by itself, without the CPU. Here the card's DMA engine fetches its own command stream from VRAM.",
  pushbuffer:
    "The ring of commands the card's FIFO engine reads from memory. The host writes commands into it and moves a 'put' pointer; the card follows behind.",
  fifo:
    "First-In, First-Out queue. Here, the card's command FIFO: the buffer between fetching commands from memory and executing them.",
  nop:
    "No-OPeration: a command that does nothing. Useful for padding, and here for filling the command FIFO so the fetcher has to wait.",
  fakequant:
    "Fake quantisation: during training, round the weights and activations to 8 bits in the forward pass but keep full-precision copies for the updates, so the model learns to live with 8-bit maths.",
  mpixel:
    "Megapixels per second: fill rate, how many pixels the card can draw per second. The throughput that matters here.",
};

export default G;
