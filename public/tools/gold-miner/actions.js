const actions = [
// DefineSprite_6/frame_1/DoAction.as
(c) => {
c.stop();
},
// DefineButton2_29/BUTTONCONDACTION on(release).as
(c) => {
c.gotoAndPlay(15);
   c.set("/:minerStrength",10);
   c.total = 10;
   c.time = 60;
   c.goalAddOn = 0;
   c.goal = 375;
   c.level = 0;
   c.stick = 0;
   c.score = 0;
   c.levelDis = 0;
},
// DefineSprite_38/frame_2/DoAction.as
(c) => {
c.gotoAndPlay(c._currentframe + c.random(30) + 1);
},
// DefineSprite_73/frame_2/DoAction.as
(c) => {
c.gotoAndPlay(c._currentframe + c.random(20) + 1);
},
// DefineButton2_78/BUTTONCONDACTION on(release).as
(c) => {
if(c.bought == 0)
   {
      c.gotoAndPlay(26);
   }
   else
   {
      c.gotoAndPlay(19);
   }
},
// DefineButton2_87/BUTTONCONDACTION on(release).as
(c) => {
c._parent.bought = 1;
   c.set("/:stick",c.resolve("/:stick") + 1);
   c.set("/:score",c.resolve("/:score") - c.price);
   c.gotoAndStop(11);
},
// DefineButton2_87/BUTTONCONDACTION on(rollOver).as
(c) => {
c._parent.discription = "炸药。你买了它以后，当你抓到较重而且钱不多的物品时, 按下上方向键即可将它炸毁，以便节省时间。";
},
// DefineSprite_88/frame_1/DoAction.as
(c) => {
c.price = 0;
if(c.resolve("/:stick") >= 5)
{
   c.gotoAndStop(11);
}
else
{
   c.gotoAndStop(2);
}
},
// DefineSprite_88/frame_2/DoAction.as
(c) => {
c.priceTemp = c.random(300) + 1;
c.price = c.priceTemp + c.resolve("/:level") * 2;
c.priceDis = "$" + c.price;
},
// DefineButton2_104/BUTTONCONDACTION on(release).as
(c) => {
c._parent.bought = 1;
   c.set("/:minerStrength",c.resolve("/:minerStrength") + 2);
   c.set("/:score",c.resolve("/:score") - c.price);
   c.gotoAndStop(11);
},
// DefineButton2_104/BUTTONCONDACTION on(rollOver).as
(c) => {
c._parent.discription = "生力水。买了它以后，在下一关中你的力气将会增加，即抓东西的速度会增加。其功效为一关。";
},
// DefineSprite_105/frame_1/DoAction.as
(c) => {
c.price = 0;
if(c.random(10) + 1 >= 5)
{
   c.gotoAndStop(11);
}
else
{
   c.gotoAndStop(2);
}
},
// DefineSprite_105/frame_2/DoAction.as
(c) => {
c.price = c.random(300) + 100;
c.priceDis = "$" + c.price;
},
// DefineButton2_110/BUTTONCONDACTION on(release).as
(c) => {
c._parent.bought = 1;
   c.set("/:cloverBonus",1);
   c.set("/:score",c.resolve("/:score") - c.price);
   c.gotoAndStop(11);
},
// DefineButton2_110/BUTTONCONDACTION on(rollOver).as
(c) => {
c._parent.discription = "幸运草。它将增强你在下一关中从色袋中取得好东西的机遇。其效用为一关。";
},
// DefineSprite_111/frame_2/DoAction.as
(c) => {
c.priceTemp1 = c.resolve("/:level") * 50;
c.priceTemp2 = c.random(c.priceTemp1) + 1;
c.price = c.priceTemp2 + c.resolve("/:level") * 2;
c.priceDis = "$" + c.price;
},
// DefineButton2_115/BUTTONCONDACTION on(release).as
(c) => {
c._parent.bought = 1;
   c.set("/:rockBonus",1);
   c.set("/:score",c.resolve("/:score") - c.price);
   c.gotoAndStop(11);
},
// DefineButton2_115/BUTTONCONDACTION on(rollOver).as
(c) => {
c._parent.discription = "石头收藏书。石头将有三次机遇会变成相当有价值的物品。其功效为一关。";
},
// DefineSprite_116/frame_1/DoAction.as
(c) => {
c.price = 0;
if(c.random(10) + 1 >= 7)
{
   c.gotoAndStop(11);
}
else
{
   c.gotoAndStop(2);
}
},
// DefineSprite_116/frame_2/DoAction.as
(c) => {
c.price = c.random(150) + 1;
c.priceDis = "$" + c.price;
},
// DefineButton2_119/BUTTONCONDACTION on(release).as
(c) => {
c._parent.bought = 1;
   c.set("/:diamondBonus",1);
   c.set("/:score",c.resolve("/:score") - c.price);
   c.gotoAndStop(11);
},
// DefineButton2_119/BUTTONCONDACTION on(rollOver).as
(c) => {
c._parent.discription = "优质钻石。在下一关中钻石将变得相当值钱。其效用为一关。";
},
// DefineSprite_120/frame_1/DoAction.as
(c) => {
c.price = 0;
if(c.random(10) + 1 >= 6)
{
   c.gotoAndStop(11);
}
else
{
   c.gotoAndStop(2);
}
},
// DefineSprite_120/frame_2/DoAction.as
(c) => {
c.priceTemp1 = c.resolve("/:level") * 100;
c.priceTemp2 = c.random(c.priceTemp1) + 1;
c.price = c.priceTemp2 + 200;
c.priceDis = "$" + c.price;
},
// DefineSprite_138/frame_1/DoAction.as
(c) => {
c.price = 100 + 20 * c.resolve("/:level");
c.priceDis = "$" + c.price;
c.discription = "";
c.bought = 0;
},
// DefineSprite_138/frame_25/DoAction.as
(c) => {
c.stop();
c._root.play();
},
// DefineButton2_153/BUTTONCONDACTION on(release).as
(c) => {
c.gotoAndPlay(10);
},
// DefineButton2_155/BUTTONCONDACTION on(press).as
(c) => {
c._root.gotoAndPlay(10);
},
// DefineSprite_169/frame_1/DoAction.as
(c) => {
c.endText = "你共获得 " + c._root.score + " 点金钱!";
c.flag = 1;
},
// DefineSprite_188/frame_1/DoAction.as
(c) => {
c.time = c.resolve("/:time");
},
// DefineSprite_188/frame_19/DoAction.as
(c) => {
c.time -= 1;
if(c.time <= 0)
{
   c.time = 0;
   if(c.resolve("/:busy") == 1)
   {
      c.gotoAndPlay(2);
   }
   else
   {
      c._root.gotoAndPlay("end");
   }
}
else if(c.time <= 10)
{
   c.gotoAndPlay(20);
}
else
{
   c.gotoAndPlay(2);
}
},
// DefineSprite_188/frame_22/DoAction.as
(c) => {
c.gotoAndPlay(2);
},
// DefineButton2_192/BUTTONCONDACTION on(release).as
(c) => {
c.gotoAndPlay(90);
},
// DefineSprite_194/frame_1/PlaceObject2_193_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 2;
   c.price = 50;
   c.weight = 3;
},
// DefineSprite_196/frame_1/PlaceObject2_195_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 5;
   c.price = 500;
   c.weight = 9;
},
// DefineSprite_201/frame_1/PlaceObject2_200_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 12;
   if(c.resolve("/:cloverBonus") == 1)
   {
      c.w2 = c.random(6) + 1;
      if(c.w2 <= 2)
      {
         c.price = "power";
      }
      else if(c.w2 <= 4)
      {
         if(c.resolve("/:stick") <= 3)
         {
            c.price = "dynamite";
         }
         else
         {
            c.price = c.random(300) + 300;
         }
      }
      else
      {
         c.price = 700;
      }
   }
   else
   {
      c.w2 = c.random(6) + 1;
      if(c.w2 <= 3)
      {
         c.price = c.random(600) + 1;
      }
      else if(c.w2 == 4)
      {
         c.price = "power";
      }
      else if(c.w2 == 5)
      {
         if(c.resolve("/:stick") <= 3)
         {
            c.price = "dynamite";
         }
         else
         {
            c.price = c.random(100) + 100;
         }
      }
      else
      {
         c.price = 800;
      }
   }
   c.w = c.random(4) + 1;
   if(c.w == 1)
   {
      c.weight = c.random(9) + 1;
   }
   else if(c.w == 2)
   {
      c.weight = (c.random(5) + 1) * -1;
   }
   else if(c.w == 3)
   {
      c.weight = 9;
   }
   else if(c.w >= 4)
   {
      c.weight = -1;
   }
},
// DefineSprite_203/frame_1/PlaceObject2_202_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 3;
   c.price = 100;
   c.weight = 7;
},
// DefineSprite_206/frame_1/PlaceObject2_205_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 14;
   if(c.resolve("/:rockBonus") == 1)
   {
      c.price = 33;
   }
   else
   {
      c.price = 11;
   }
   c.weight = 8;
},
// DefineSprite_209/frame_1/PlaceObject2_208_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 8;
   if(c.resolve("/:rockBonus") == 1)
   {
      c.price = 60;
   }
   else
   {
      c.price = 20;
   }
   c.weight = 9;
},
// DefineSprite_235/frame_2/DoAction.as
(c) => {
c.gotoAndPlay(c._currentframe + c.random(45) + 1);
},
// DefineSprite_238/frame_20/DoAction.as
(c) => {
c.gotoAndPlay(1);
},
// DefineSprite_238/frame_34/DoAction.as
(c) => {
c._root.C.cl.d.gotoAndStop(2);
},
// DefineButton2_248/BUTTONCONDACTION on(keyPress Down).as
(c) => {
c._root.miner.gotoAndStop("down");
   c._parent.stop();
   c.play();
},
// DefineSprite_253/frame_9/PlaceObject2_252_16/CLIPACTIONRECORD onClipEvent(enterFrame).as
(c) => {
c.x = 1;
   while(c.resolve("/:things") >= c.x)
   {
      if(c.hitTest("_root.T" + c.x + ".ob.box"))
      {
         c.resolve("_root.T" + c.x).gotoAndStop(2);
      }
      c.x++;
   }
},
// DefineSprite_255/frame_2/PlaceObject2_250_1/CLIPACTIONRECORD onClipEvent(enterFrame).as
(c) => {
c._parent._x += (c._parent._parent.claw._x - c._parent._x) * 0.5;
   c._parent._y += (c._parent._parent.claw._y - c._parent._y) * 0.5;
   if(c.hitTest(c._parent._parent.claw.box))
   {
      c._parent._parent.price = 0;
      c._parent._parent.stickBonus = 1;
      c._parent._parent.claw.gotoAndStop(20);
      c._parent.nextFrame();
   }
},
// DefineSprite_277/frame_1/DoAction.as
(c) => {
c.speedx = (c.random(3) - 1) / 75;
c.speedy = (c.random(3) + 1) / 75;
c.life = c.random(30) + 20;
c.ap2 = 10;
},
// DefineSprite_277/frame_2/DoAction.as
(c) => {
c.curx = c._x;
c.cury = c._y;
c._x = Number(c.curx) + Number(c.speedx);
c._y = Number(c.cury) + Number(c.speedy);
c.ap = 75 * c.life / 70;
c._alpha = c.ap;
c._xscale = c.ap * 0.5;
c._yscale = c.ap * 0.5;
c.speedx = Number(c.speedx) - Number((c.random(51) - 25) / c.ap2);
c.speedy = Number(c.speedy) - Number((c.random(51) - 25) / c.ap2);
c.life -= 1;
c.ap2 += 100;
if(Number(c.life) < 0)
{
   c.removeSelf();
   c.stop();
}
},
// DefineSprite_277/frame_3/DoAction.as
(c) => {
c.gotoAndPlay(c._currentframe - 1);
},
// DefineSprite_279/frame_1/PlaceObject2_278_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 11;
   if(c.resolve("/:diamondBonus") == 1)
   {
      c.price = 900;
   }
   else
   {
      c.price = 600;
   }
   c.weight = 2;
},
// DefineSprite_281/frame_1/DoAction.as
(c) => {
if(c._parent.object >= 1)
{
   c.gotoAndStop(c._parent.object);
}
else
{
   c.stop();
}
},
// DefineSprite_281/frame_1/PlaceObject2_256_1/CLIPACTIONRECORD onClipEvent(enterFrame).as
(c) => {
c.x = 1;
   while(c.resolve("/:things") >= c.x)
   {
      if(c.hitTest("_root.T" + c.x + ".ob.box") && c._parent.busy == 0)
      {
         c._parent.busy = 1;
         c._parent.price = c.resolve("_root.T" + c.x + ".ob.price");
         c._parent.object = c.resolve("_root.T" + c.x + ".ob.object");
         c._parent.weight = c.resolve("_root.T" + c.x + ".ob.weight");
         c._parent.claw.gotoAndStop(c._parent.object);
         c._root.miner.gotoAndStop("up");
         c.resolve("_root.T" + c.x).gotoAndStop(2);
         c._parent.gotoAndPlay("up" + c._parent.up);
      }
      c.x++;
   }
},
// DefineButton2_283/BUTTONCONDACTION on(keyPress Right).as
(c) => {
c._root.miner.gotoAndStop("up");
   c.gotoAndPlay("up" + c.up);
},
// DefineButton2_284/BUTTONCONDACTION on(keyPress Up).as
(c) => {
if(c.resolve("/:stick") >= 1)
   {
      c.set("/:stick",c.resolve("/:stick") - 1);
      c._root.dynMov.prevFrame();
      c._root.miner.m.gotoAndPlay("throw");
      c.nextFrame();
   }
},
// DefineSprite_288/frame_1/DoAction.as
(c) => {
c.stop();
c.weight = -1;
c.object = 0;
c.price = 0;
c.busy = 0;
c.stickBonus = 0;
},
// DefineSprite_288/frame_2/DoAction.as
(c) => {
c.up = c._currentframe;
},
// DefineSprite_288/frame_43/DoAction.as
(c) => {
c._root.miner.gotoAndStop("up");
},
// DefineSprite_288/frame_44/PlaceObject2_287_34/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
if(c._parent.weight > 1)
   {
      c._parent.stop();
   }
   else if(c._parent.weight == -1)
   {
      c._parent.stickBonus = 1;
      c._parent.weight = 0;
   }
},
// DefineSprite_288/frame_44/PlaceObject2_287_34/CLIPACTIONRECORD onClipEvent(enterFrame).as
(c) => {
if(c._parent.stickBonus == 1 || c.resolve("/:strength") == 1)
   {
      c._parent.gotoAndPlay(c._parent._currentframe + 15);
   }
   else
   {
      c._parent.gotoAndStop(c._parent._currentframe + (c.resolve("/:minerStrength") - c._parent.weight));
   }
},
// DefineSprite_288/frame_286/DoAction.as
(c) => {
c.play();
},
// DefineSprite_288/frame_293/DoAction.as
(c) => {
c.stop();
c._root.bonus.bscore = c.price;
c._root.bonus.gotoAndPlay(2);
},
// DefineSprite_289/frame_2/DoAction.as
(c) => {
c.gotoAndPlay(c._currentframe + c.random(82) + 1);
},
// DefineSprite_289/frame_86/DoAction.as
(c) => {
c.gotoAndPlay(3);
},
// DefineSprite_290/frame_1/DoAction.as
(c) => {
c.gotoAndStop(c.resolve("/:stick") + 1);
},
// DefineSprite_306/frame_1/DoAction.as
(c) => {
c.stop();
c.bscore = 0;
c.set("/:busy",0);
},
// DefineSprite_306/frame_2/DoAction.as
(c) => {
c._root.miner.gotoAndStop(1);
},
// DefineSprite_306/frame_3/DoAction.as
(c) => {
if(c.bscore == 0)
{
   c.gotoAndStop(1);
   c._root.C.gotoAndPlay(1);
}
else if(c.bscore == "power")
{
   c.gotoAndPlay(36);
}
else if(c.bscore == "dynamite")
{
   c.gotoAndPlay(61);
}
},
// DefineSprite_306/frame_4/DoAction.as
(c) => {
c.bscoreDis = "$" + c.bscore;
c.set("/:busy",1);
},
// DefineSprite_306/frame_32/DoAction.as
(c) => {
c.set("/:score",c.resolve("/:score") + c.bscore);
c._root.C.gotoAndPlay(1);
},
// DefineSprite_306/frame_34/DoAction.as
(c) => {
c.gotoAndStop(1);
},
// DefineSprite_306/frame_36/DoAction.as
(c) => {
c.set("/:strength",1);
c._root.miner.gotoAndStop("strength");
},
// DefineSprite_306/frame_56/DoAction.as
(c) => {
c._root.C.gotoAndPlay(1);
c._root.miner.gotoAndStop(1);
c.gotoAndStop(1);
},
// DefineSprite_306/frame_78/DoAction.as
(c) => {
c.set("/:stick",c.resolve("/:stick") + 1);
c._root.dynMov.nextFrame();
},
// DefineSprite_306/frame_79/DoAction.as
(c) => {
c._root.C.gotoAndPlay(1);
c.gotoAndStop(1);
},
// DefineSprite_314/frame_1/PlaceObject2_313_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 4;
   c.price = 250;
   c.weight = 8;
},
// DefineSprite_317/frame_1/PlaceObject2_316_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 6;
   c.price = 2;
   c.weight = 3;
},
// DefineSprite_319/frame_1/PlaceObject2_318_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 10;
   if(c.resolve("/:diamondBonus") == 1)
   {
      c.price = 902;
   }
   else
   {
      c.price = 602;
   }
   c.weight = 5;
},
// DefineSprite_322/frame_1/PlaceObject2_321_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 7;
   c.price = 7;
   c.weight = 3;
},
// DefineSprite_324/frame_1/PlaceObject2_323_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 13;
   c.price = 20;
   c.weight = 2;
},
// DefineSprite_330/frame_1/PlaceObject2_329_1/CLIPACTIONRECORD onClipEvent(load).as
(c) => {
c.object = 9;
   c.price = 1;
   c.weight = 2;
},
// frame_1/DoAction.as
(c) => {

},
// frame_2/PlaceObject2_6_1/CLIPACTIONRECORD onClipEvent(enterFrame).as
(c) => {
c.loaded = c.int(c._root.getBytesLoaded() / 7000);
   c.gotoAndStop(c.loaded);
},
// frame_6/DoAction.as
(c) => {
if(c._framesloaded < 180)
{
   c.gotoAndPlay(c._currentframe - 3);
}
},
// frame_15/DoAction.as
(c) => {
c.goal = 375;
c.goalAddOn += 275;
c.goal += c.goalAddOn;
c.goalDis = "$" + c.goal;
c.levelDis = 1;
c.level = 1;
},
// frame_48/DoAction.as
(c) => {
c.gotoAndStop("L" + c.level + "_" + (c.random(3) + 1));
c.strength = 0;
},
// frame_52/DoAction.as
(c) => {
if(c.levelDis <= 9)
{
   c.goalAddOn += 270;
}
c.goal += c.goalAddOn;
c.goalDis = "$" + c.goal;
c.levelDis += 1;
c.level += 1;
if(c.total < c.level)
{
   c.level = 4;
}
},
// frame_86/DoAction.as
(c) => {
c.gotoAndStop("L" + c.level + "_" + (c.random(3) + 1));
},
// frame_90/DoAction.as
(c) => {
if(c.score >= c.goal)
{
   c.gotoAndPlay(94);
}
else
{
   c.gotoAndPlay(140);
}
},
// frame_130/DoAction.as
(c) => {
c.stop();
c.set("/:strength",0);
c.set("/:minerStrength",10);
c.set("/:diamondBonus",0);
c.set("/:rockBonus",0);
c.set("/:cloverBonus",0);
},
// frame_132/DoAction.as
(c) => {
c.gotoAndPlay(52);
},
// frame_173/DoAction.as
(c) => {
c.things = 15;
c.stop();
},
// frame_182/DoAction.as
(c) => {
c.things = 20;
c.stop();
},
// frame_192/DoAction.as
(c) => {
c.things = 17;
c.stop();
},
// frame_202/DoAction.as
(c) => {
c.things = 18;
c.stop();
},
// frame_211/DoAction.as
(c) => {
c.things = 22;
c.stop();
},
// frame_249/DoAction.as
(c) => {
c.things = 27;
c.stop();
},
// frame_253/DoAction.as
(c) => {
c.things = 26;
c.stop();
},
// frame_263/DoAction.as
(c) => {
c.things = 16;
c.stop();
}
];
