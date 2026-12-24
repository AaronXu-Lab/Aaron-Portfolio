import{z as t}from"./useToast-nAHff8_B.js";function o(e){return`/soiawork/static/${e.replace(/^\/?static\//,"")}`}const i={"logo.svg":"brand/logo-spacious-background.svg"};function l(e){t.add({title:e.title,description:e.description,info:"titleDescription",showAction:!0,action:{label:e.actionLabel,onClick:()=>{}}})}function r(e){return o(i[e]??e)}const c={sonner:{title:"功能暂未实现",description:"你要是看到这个说明代码没删干净",actionLabel:"牛逼👍"},boolean:!0,zero:0,smallNumber:7,number:42,amount:"42.00",percentage:"42%",duration:"42 秒",distance:"42 km",relativeTime:"42 分钟前",title:"小车正穿行在落基山脉",description:"小车正穿行在落基山脉蜿蜒曲折的盘山公路上。克里斯朵夫·李维静静地望着窗外，看到了一块交通指示牌：「疯狂星期四 vivo 50。」",article:["小车正穿行在落基山脉蜿蜒曲折的盘山公路上。克里斯朵夫·李维静静地望着窗外，发现每当车子即将行驶到无路的关头，路边都会出现一块交通指示牌：「前方转弯」或「注意！急转弯」。而拐过每一道弯之后，前方照例又是一片柳暗花明，豁然开朗。","山路弯弯，峰回路转，「前方转弯」几个大字一次次地冲击着他的眼球，也渐渐叩开了他的心扉：原来，不是路已到了尽头，而是该转弯了。路在脚下，更在心中，心随路转，心路常宽。学会转弯也是人生的智慧，因为挫折往往是转折，危机同时是转机。","阳光穿透云层洒在山谷间，仿佛为这条曲折的旅途铺上一道柔和的金色光带。树影斑驳，风吹动着松林沙沙作响，如同老朋友低声絮语。车窗外的风景不断变换，从密林到峭壁，从低谷到云间，似乎在无声地诉说着旅途的哲理：人生并非一路直行，反倒是那些看似绝境的转弯，才真正带我们走向未知的风景。","克里斯朵夫沉思着，脑海中浮现出自己过往的经历。几年前，他曾一度陷入人生的低谷。那时候他刚刚失业，婚姻触礁，朋友也一个个渐行渐远。他常常独自坐在空荡的房间里，怀疑人生是否已经到此为止。但如今，在这条山路上，当他看到那一块块「前方转弯」的指示牌时，忽然意识到：也许，生活正是这样提醒着我们，某些看似崩塌的瞬间，不过是命运安排的一次方向调整。","司机轻踩刹车，车身在转弯处轻微晃动，但随即稳稳地驶入下一个弯道。克里斯朵夫也微微晃了一下身子，却没有扶稳自己，而是任由身体随着车的节奏前倾、后仰。他闭上眼睛，深吸一口气，仿佛要将这山间的空气深深印刻在记忆中——那是一种混合着松脂、岩石与雪水的清新味道，提醒他此刻是真实的，是活着的。","他睁开眼时，目光越过车窗，看见远处有一头野鹿正在林间低头觅食，耳朵灵敏地颤动着，却并未因汽车的驶过而逃离。这一幕让他突然感到一种久违的平静。或许，生活并不要求我们时刻奔跑，有时，驻足于某一个转角，看一眼风景，听一听风声，也是一种继续前行的方式。","山道尽头，一抹雪线若隐若现，仿佛是终点，又像是新的起点。车子继续向前，发动机的轰鸣声回荡在山谷中，像是一首未完的诗。克里斯朵夫心中泛起一个念头：也许，每一次的「前方转弯」不仅仅是一个交通提示，更像是生活在轻声说：「不用害怕，你还有路要走。」","他轻轻笑了，转头望向身边的副驾驶，那里空着，却仿佛坐着那个曾经年少的自己，眼中闪烁着天真的光。他在心中默默对那少年说：「放心吧，虽然路弯弯曲曲，但我会一直走下去，哪怕前方再有多少个转弯。」","车子绕过最后一个急弯，豁然进入一个开阔的平台。前方，是一片辽阔的高原，蓝天低垂，山峦如黛。克里斯朵夫知道，这并不是终点，而只是又一个起点——但这一次，他准备好了。"].join("<br/>"),code:{source:`type Cell = 0 | 1;
type Grid = Cell[][];

const ROWS = 20;
const COLS = 40;

/**
 * Count the number of living neighbors around a cell.
 * The grid wraps around at the edges.
 */
function countNeighbors(
  grid: Grid,
  row: number,
  col: number
): number {
  let count = 0;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      // Skip the current cell itself.
      if (dr === 0 && dc === 0) continue;

      const r = (row + dr + ROWS) % ROWS;
      const c = (col + dc + COLS) % COLS;

      count += grid[r][c];
    }
  }

  return count;
}

/**
 * Compute the next generation according to Conway's rules:
 *
 * 1. A live cell with fewer than 2 neighbors dies.
 * 2. A live cell with 2 or 3 neighbors survives.
 * 3. A live cell with more than 3 neighbors dies.
 * 4. A dead cell with exactly 3 neighbors becomes alive.
 */
function nextGeneration(grid: Grid): Grid {
  return grid.map((row, r) =>
    row.map((cell, c) => {
      const neighbors = countNeighbors(grid, r, c);

      if (cell === 1) {
        return neighbors === 2 || neighbors === 3 ? 1 : 0;
      }

      return neighbors === 3 ? 1 : 0;
    })
  );
}

/**
 * Create an empty grid.
 */
function createGrid(): Grid {
  return Array.from({ length: ROWS }, () =>
    Array<Cell>(COLS).fill(0)
  );
}

/**
 * Add a classic "glider" pattern.
 */
function addGlider(
  grid: Grid,
  row: number,
  col: number
): void {
  const pattern = [
    [0, 1, 0],
    [0, 0, 1],
    [1, 1, 1],
  ] as const;

  pattern.forEach((line, r) => {
    line.forEach((cell, c) => {
      grid[row + r][col + c] = cell;
    });
  });
}

/**
 * Render the grid in the terminal.
 */
function render(grid: Grid): void {
  console.clear();

  const output = grid
    .map(row =>
      row.map(cell => (cell ? "█" : " ")).join("")
    )
    .join("\\n");

  console.log(output);
}

// Initialize the simulation.
let grid = createGrid();

addGlider(grid, 2, 4);
addGlider(grid, 10, 20);

// Advance one generation every 100 ms.
setInterval(() => {
  render(grid);
  grid = nextGeneration(grid);
}, 100);
`,language:"typescript"},personName:"克里斯朵夫·李维",organization:"四十二度科技有线公司",email:"forty-two@42.example.com",phone:"+86 000 0000 0042",url:"https://42.example.com",host:"*.42.example.com",localPath:"/example/axo/00000042",shellCommand:"python /example/axo/00000042/task.py *",address:"示例省示例市四十二号路 42 号",date:"2038-01-19",time:"03:14:07",datetime:"2038-01-19 03:14:07",ids:{agent:"agent_00000042",credential:"cred_00000042",user:"usr_00000042",project:"proj_00000042",session:"ses_00000042",job:"job_00000042",automation:"auto_00000042",worker:"worker_00000042"},statuses:{idle:"待处理",running:"执行中",succeeded:"已完成",failed:"执行失败",disabled:"已停用"},tags:["假数据 · 默认","假数据 · 边界","假数据 · 极端数量"],avatar:{defaultSrc:r("avatar-default.svg"),initials:"克李"},image:r("logo.svg"),fileName:"第四十二号文件.pdf",fileNames:["step-1.py","note-1.md","report.md","第四十二号文件.pdf"]};export{c as F,l as n,o as p};
