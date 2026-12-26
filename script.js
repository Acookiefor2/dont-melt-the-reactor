// NUCLEAR REACTOR GAME
// if you are reading this im sorry
// it works tho. dont touch the order of stuff in doOneStep() i mean it

var canvas = document.getElementById("canvas");
var ctx = canvas.getContext("2d");
ctx.scale(2, 2); // canvas is double size so now i can pretend its 1000 x 600
ctx.imageSmoothingQuality = "high";

var slider = document.getElementById("slider");
var sliderBox = document.getElementById("sliderBox");
var sliderNumber = document.getElementById("sliderNumber");
var scramBtn = document.getElementById("scramBtn");
var nextBtn = document.getElementById("nextBtn");
var caption = document.getElementById("caption");
var popup = document.getElementById("popup");
var popupTitle = document.getElementById("popupTitle");
var popupText = document.getElementById("popupText");
var freeButtons = document.getElementById("freeButtons");
var pumpBtn = document.getElementById("pumpBtn");
var jamBtn = document.getElementById("jamBtn");
var resetBtn = document.getElementById("resetBtn");
var soundBtn = document.getElementById("soundBtn");

// ---------- all the variables (there is a lot) ----------

var neutrons = [];
var atoms = [];
var temp = 290;
var rodDepth = 0.9;               // what the slider says
var rodNow = [0.9, 0.9, 0.9, 0.9]; // where the rods really are, they slide there slowly
var rodX = [150, 290, 430, 570];
var pumpsOn = true;
var rodJammed = false;
var scrammed = false;
var spareTimer = 0;
var spareOn = true;

var chapter = "1";     // "1" "2" "3a" "3b" "3c" "4" "5"
var phase = "text";    // "text" "play" "melt" "black"
var nextThing = "";    // what happens when you press next
var holdTime = 0;      // in frames not seconds!! 60 = 1 second
var holdNeeded = 0;
var holdPart = 1;      // only 3b uses this
var zoneLow = 0;
var zoneHigh = 0;
var meltTimer = 0;
var blackTimer = 0;
var scramTimer = 0;
var scramClicks = 0;
var notYetTimer = 0;     // when you press scram too early the message stays for a bit
var notYetClicks = 0;
var oldCaption = "";     // so i can put the normal caption back after
var fanAngle = 0;
var frame = 0;         // counts forever
var started = false;   // chapter 2, did they click yet
var didSplit = false;  // chapter 1, did he split yet


// ---------- pictures ----------

var pics = {};
var picNames = ["atom", "wobble", "peanut", "chunk_big", "chunk_small", "neutron",
  "status_normal", "status_concerning", "status_meltdown",
  "melt_1", "melt_2", "melt_3", "melt_4"];
var picsLoaded = 0;

for (var i = 0; i < picNames.length; i++) {
  var img = new Image();
  img.onload = function () {
    picsLoaded = picsLoaded + 1;
    // dont start until ALL of them are here or drawImage explodes
    if (picsLoaded == picNames.length) {
      startGame();
    }
  };
  img.onerror = function () {
    caption.textContent = "a picture is missing from the art folder :( check the file names";
  };
  img.src = "art/" + picNames[i] + ".png";
  pics[picNames[i]] = img;
}

// ---------- sounds ----------
// i made all of these myself:
// pop = idk how i made it, button = my space bar, fan = my actual fan,
// meltdown = i shook a packet of chips, alarm = just me talking

var soundOn = true;
var fanSound = new Audio("sound/fan.wav");
fanSound.loop = true;
var buttonSound = new Audio("sound/button.wav");
var meltSound = new Audio("sound/meltdown.wav");
var alarmSound = new Audio("sound/alarm.wav");
var alarmWait = 0; // little break before i say it again

// one pop cant play on top of itself so theres 8 and they take turns
var pops = [];
for (var i = 0; i < 8; i++) {
  pops.push(new Audio("sound/pop.wav"));
}
var whichPop = 0;
var lastPop = 0;
var fanSpeed = 1; // 1 = normal, 0 = dead

// speed also changes how deep it sounds. slow = deep
function playSound(sound, volume, speed) {
  if (soundOn == false) {
    return;
  }
  sound.currentTime = 0;
  sound.volume = volume;
  sound.preservesPitch = false; // without this it doesnt get deeper
  sound.playbackRate = speed;
  sound.play().catch(function () {
    // no sound then, who cares, dont crash
  });
}

function playPop() {
  if (chapter == "1") {
    playSound(pops[0], 1, 0.7); // big guy big pop
    return;
  }
  if (frame - lastPop < 4) {
    return; // too many at once sounds horrible
  }
  lastPop = frame;
  // random speed so they dont all sound the same
  playSound(pops[whichPop], 0.35, 0.8 + Math.random() * 0.6);
  whichPop = whichPop + 1;
  if (whichPop >= 8) {
    whichPop = 0;
  }
}

// says the alarm over and over until they press scram
function updateAlarm() {
  if (chapter == "4" && phase == "play" && scrammed == false && soundOn == true) {
    if (alarmSound.paused == true || alarmSound.ended == true) {
      if (alarmWait > 0) {
        alarmWait = alarmWait - 1;
      } else {
        playSound(alarmSound, 1, 1);
        alarmWait = 90; // 1.5 seconds
      }
    }
  } else {
    alarmSound.pause(); // cuts me off in the middle of talking lol
    alarmWait = 0;
  }
}

// makes the fan slow down when the pumps die
function updateFan() {
  if (pumpsOn == true) {
    fanSpeed = fanSpeed + 0.03;
    if (fanSpeed > 1) {
      fanSpeed = 1;
    }
  } else {
    fanSpeed = fanSpeed - 0.007;
    if (fanSpeed < 0) {
      fanSpeed = 0;
    }
  }
  fanAngle = fanAngle + 0.15 * fanSpeed;

  if (soundOn == false || chapter == "1" || phase == "black" || fanSpeed < 0.15) {
    fanSound.pause();
  } else {
    fanSound.preservesPitch = false;
    fanSound.playbackRate = 0.3 + fanSpeed * 0.7;
    if (phase == "text") {
      fanSound.volume = 0.12 * fanSpeed; // shh people are reading
    } else {
      fanSound.volume = 0.3 * fanSpeed;
    }
    if (fanSound.paused == true) {
      fanSound.play().catch(function () {});
    }
  }
}


// draws a picture with x y in the MIDDLE. i only give the width and it does the height
function drawPic(name, x, y, width) {
  var p = pics[name];
  var height = width * p.height / p.width;
  ctx.drawImage(p, x - width / 2, y - height / 2, width, height);
}


// ---------- making stuff ----------

function makeAtoms() {
  atoms = [];
  if (chapter == "1") {
    // just the one big guy
    atoms.push({ x: 360, y: 320, state: "whole", timer: 0 });
  } else {
    // i know this can be a loop in a loop with math but this is easier to look at
    var columns = [80, 220, 360, 500, 640];
    var rows = [170, 260, 350, 440, 530];
    for (var c = 0; c < columns.length; c++) {
      for (var r = 0; r < rows.length; r++) {
        atoms.push({ x: columns[c], y: rows[r], state: "whole", timer: 0 });
      }
    }
  }
}

function addNeutron(x, y) {
  if (neutrons.length >= 300) {
    return; // laptop was crying
  }
  var angle = Math.random() * Math.PI * 2;
  // cos and sin make it go in a random direction. dont ask me why
  neutrons.push({ x: x, y: y, vx: Math.cos(angle) * 3, vy: Math.sin(angle) * 3 });
}

function addSpareNeutron() {
  addNeutron(20 + Math.random() * 680, 60 + Math.random() * 520);
}

// puts EVERYTHING back. if something is weird after try again its probably missing in here
function resetWorld() {
  neutrons = [];
  temp = 290;
  pumpsOn = true;
  rodJammed = false;
  scrammed = false;
  spareTimer = 0;
  spareOn = true;
  fanSpeed = 1;
  holdTime = 0;
  holdPart = 1;
  holdNeeded = 0;
  zoneLow = 0;
  zoneHigh = 0;
  meltTimer = 0;
  blackTimer = 0;
  scramTimer = 0;
  scramClicks = 0;
  started = false;
  didSplit = false;
  setRods(0.9);
  rodNow = [0.9, 0.9, 0.9, 0.9];
  scramBtn.classList.remove("lit");
  scramBtn.classList.remove("pressed");
  makeAtoms();
}

function setRods(d) {
  rodDepth = d;
  slider.value = d;
  sliderNumber.textContent = Math.round(d * 100) + "% in";
}

function say(words) {
  if (notYetTimer > 0) {
    oldCaption = words; // wait your turn
    return;
  }
  // without the if the screen reader thing goes crazy 60 times a second
  if (caption.textContent != words) {
    caption.textContent = words;
  }
}


// they pressed scram before the last shift
function sayNotYet() {
  if (notYetTimer <= 0) {
    oldCaption = caption.textContent;
  }
  notYetTimer = 120; // 2 seconds
  notYetClicks = notYetClicks + 1;
  if (notYetClicks == 1) {
    caption.textContent = "Not yet. Thats only for emergencies";
  } else if (notYetClicks == 2) {
    caption.textContent = "Still not yet";
  } else if (notYetClicks == 3) {
    caption.textContent = "Why do you want to press it so bad";
  } else {
    caption.textContent = "Nope. Not yet";
  }
}


// ---------- the text boxes ----------
// ALL the story text is in here so its easy to change

function showText(which) {
  phase = "text";
  notYetTimer = 0;
  popup.hidden = false;
  popup.scrollTop = 0;
  nextBtn.hidden = false;
  nextBtn.textContent = "Next";
  nextThing = which;
  say("");

  if (which == "intro") {
    popupTitle.textContent = "One atom";
    popupText.innerHTML =
      "<p>This guy is <b>uranium</b>. Hes big and wobbly and probably barely holding on</p>" +
      "<p>Do you know what happens when you throw a ball at someone? You dont? Well we have a <b>neutron</b>. Its just a ball. Do you wanna throw it?</p>" +
      "<p class='small'>Disclaimer: do not sue me this is not scientifically accurate</p>";
  } else if (which == "fission") {
    popupTitle.textContent = "Why is it called fission";
    popupText.innerHTML =
      "<img src='art/peanut.png' alt='uranium stretching right before it splits in two'>" +
      "<p>So its Christmas 1938 right? Some gal (lise Meitner) goes on a walk with her nephew (Otto Frisch) in like Sweden because its snowing and they like the snow. I dont know why</p>" +
      "<p>While doodling on scraps of paper they figured out you can <b>split the uranium atom in two</b>. Who would have guessed doodling leads to a major scientific discovery?</p>" +
      "<p>But now it needs a name. Look at the diagram very carefully, it looks like the mitosis from high school. So the nephew asked a biologist and the biologist said <b>fission</b>, borrowed from bacteria</p>";
  } else if (which == "2") {
    popupTitle.textContent = "More atoms";
    popupText.innerHTML =
      "<p>Look at this. You threw one neutron and <b>two came out</b>. Unlimited energy!!! No, not unlimited energy</p>" +
      "<p>They were inside the uranium the whole time. When he snaps the smaller pieces dont need that many so the extra ones fly out</p>" +
      "<p>Now we have two balls so we can hit two more uraniums. Then more and more and more until there is infinite uranium</p>" +
      "<p>But wait where will we get infinite uranium from?</p>";
  } else if (which == "3a") {
    popupTitle.textContent = "First shift";
    popupText.innerHTML =
      "<p>Why did you let the temperature go that high? WHY? Are you just playing with peoples lives? You know this code is sentient</p>" +
      "<p class='small'>Note: its not actually sentient dont sue me</p>" +
      "<p>See those blue things I drew terribly? Those are <b>control rods</b>. They eat your neutrons. Theyre hungry as hell. Push them in so it gets cold. I dont care how cold, make it 0 Kelvin. I mean not literally but you get the point</p>" +
      "<p>Keep it between <b>400 and 900</b></p>";
  } else if (which == "3b") {
    popupTitle.textContent = "Hey, you did your job";
    popupText.innerHTML =
      "<p>Congratulations. Its 7 am and people need more power so make it <b>hotter</b>. The reactor btw not you. You cant become any hotter</p>" +
      "<p>Anyways once everyone goes to work bring it <b>back down</b>. Supply and demand. You know this</p>";
  } else if (which == "3c") {
    popupTitle.textContent = "One rod jams";
    popupText.innerHTML =
      "<p>Hey, bad news. Tim from management said Rod 2 was taking up too much resources so they made it <b>freeze halfway</b>. Its not going to listen to you</p>" +
      "<p>The other three work so please keep it between <b>400 and 900</b>. If it gets too hot go even deeper with the rods</p>";
  } else if (which == "4") {
    popupTitle.textContent = "Last shift";
    popupText.innerHTML =
      "<p>Hey, so Tim from management realized that possibly nuking the entire local area and biodiversity might not be worth it. So they fixed it. Also you dont get coffee, thats too expensive now</p>" +
      "<p>There is one big button I havent let you touch. I know you want to touch it. You see shiny button you want to touch it. Its the <b>SCRAM</b> button. It drops every rod and stops the reaction</p>" +
      "<p>But you wont need it at all. I trust you. You will never do anything wrong</p>";
  } else if (which == "5") {
    popupTitle.textContent = "You did everything right";
    popupText.innerHTML =
      "<p>Oh my god the button actually worked. I mean of course it was going to work. The splitting <b>really did stop</b>. Holy, bro we didnt check this in engineering. I mean yes it was totally checked</p>" +
      "<p>The problem is the broken pieces are still in there. They are unstable so they fall apart by themselves and that gives off heat too. I think we call this <b>decay heat</b></p>" +
      "<p>Right after the shutdown its only like <b>6 to 7%</b> of full power but no button can turn it off. All we can do is keep cooling it</p>" +
      "<p>The problem is our pumps are dead. So good luck I believe in you</p>";
  } else if (which == "5b") {
    popupTitle.textContent = "This really happened";
    popupText.innerHTML =
      "<p>So this actually happened. <b>Fukushima 2011</b>. I dont think I can make jokes about this or I will get sued</p>" +
      "<p>An earthquake hit and the running reactors shut down by themselves, which is good, thats what they should do. But then a goddamn tsunami hit and took out the power for cooling. <b>Three reactors melted down</b> and all three were already switched off</p>" +
      "<p class='small'>Note: this game is simplified. A real uranium atom has like I dont know 235 or more balls. And if real reactors ran this easily we would have the jobs by now</p>" +
      "<p>But now you have it for free so break it however you want</p>" +
      "<p>Shout out to all the nuclear engineers and workers out there. They are very cool and nerdy in a good way</p>";
    nextBtn.textContent = "Free play";
  } else if (which == "retry") {
    popupTitle.textContent = "You melted it";
    popupText.innerHTML =
      "<p>Hey buddy, so you know what you did there? Im pretty sure you made the local area and the biodiversity <b>uninhabitable</b> for a couple of decades. This will be felt down the area for years</p>" +
      "<p>It got past <b>2850 degrees</b> so the fuel is now melting</p>" +
      "<p>So yeah sleep tight tonight knowing what you did</p>";
    nextBtn.textContent = "Try again";
  }
}

// this is what the next button does. its just a really long if
function nextClicked() {
  if (phase == "play" && chapter == "1") {
    showText("fission");
  } else if (phase != "text") {
    // do nothing
  } else if (nextThing == "intro") {
    startChapter("1");
  } else if (nextThing == "fission") {
    chapter = "2";
    resetWorld();
    hideRods();
    showText("2");
  } else if (nextThing == "2") {
    startChapter("2");
  } else if (nextThing == "3a") {
    startChapter("3a");
  } else if (nextThing == "3b") {
    startChapter("3b");
  } else if (nextThing == "3c") {
    startChapter("3c");
  } else if (nextThing == "4") {
    startChapter("4");
  } else if (nextThing == "5") {
    showText("5b");
  } else if (nextThing == "5b") {
    startChapter("5");
  } else if (nextThing == "retry") {
    startChapter(chapter); // same one again
  }
}

function hideRods() {
  setRods(0);
  rodNow = [0, 0, 0, 0];
}

function startChapter(which) {
  chapter = which;
  resetWorld();
  phase = "play";
  meltSound.pause();
  notYetTimer = 0;
  popup.hidden = true;
  nextBtn.hidden = true;

  if (chapter == "1") {
    hideRods();
    say("Click anywhere in the core to shoot a neutron at him");
  } else if (chapter == "2") {
    hideRods();
    say("Click once in the core. Just once.");
  } else if (chapter == "3a") {
    zoneLow = 400;
    zoneHigh = 900;
    holdNeeded = 30 * 60;
  } else if (chapter == "3b") {
    zoneLow = 800;
    zoneHigh = 1200;
    holdNeeded = 25 * 60;
  } else if (chapter == "3c") {
    zoneLow = 400;
    zoneHigh = 900;
    holdNeeded = 45 * 60;
    rodJammed = true;
    rodNow[1] = 0.5;
  } else if (chapter == "4") {
    temp = 600;
    scramBtn.classList.add("lit");
    say("ALARM! Hit the SCRAM button!");
  } else if (chapter == "5") {
    say("Free play. Click the core to add neutrons");
  }

  if (chapter != "1" && chapter != "2") {
    // give it a few so it doesnt take forever to wake up
    addSpareNeutron();
    addSpareNeutron();
    addSpareNeutron();
  }
}

// turns the buttons on and off depending on where we are. runs every frame because
// i kept forgetting to call it
function updateButtons() {
  if (chapter == "1" || chapter == "2") {
    sliderBox.hidden = true;
  } else {
    sliderBox.hidden = false;
  }

  if (phase != "play") {
    slider.disabled = true;
  } else if (chapter == "4") {
    slider.disabled = true;
  } else if (scrammed == true) {
    slider.disabled = true;
  } else {
    slider.disabled = false;
  }

  if (phase == "play" && (chapter == "4" || chapter == "5")) {
    scramBtn.disabled = false;
    scramBtn.classList.remove("locked");
  } else if (chapter != "4" && chapter != "5" && (phase == "play" || phase == "text")) {
    // looks off but you can still press it, it just says not yet
    // (if its disabled for real the click never happens and people think its broken)
    scramBtn.disabled = false;
    scramBtn.classList.add("locked");
  } else {
    scramBtn.disabled = true;
    scramBtn.classList.remove("locked");
  }

  if (chapter == "5" && phase == "play") {
    freeButtons.hidden = false;
  } else {
    freeButtons.hidden = true;
  }

  if (pumpsOn == true) {
    pumpBtn.textContent = "Turn pumps off";
  } else {
    pumpBtn.textContent = "Turn pumps on";
  }
  if (rodJammed == true) {
    jamBtn.textContent = "Fix the rod";
  } else {
    jamBtn.textContent = "Jam a rod";
  }
}


// ---------- the actual reactor ----------

// what the hell is this function
// (its the whole game. runs 60 times a second. the order matters!!)
function doOneStep() {
  frame = frame + 1;

  if (notYetTimer > 0) {
    notYetTimer = notYetTimer - 1;
    if (notYetTimer == 0) {
      say(oldCaption);
    }
  }

  updateFan();
  updateAlarm();

  if (phase == "text") {
    return;
  } else if (phase == "melt") {
    doMelt();
    return;
  } else if (phase == "black") {
    blackTimer = blackTimer + 1;
    if (blackTimer >= 60) {
      chapter = "5";
      var endTemp = temp;
      resetWorld();
      // put the bad stuff back so the panel matches the text. free play resets it for real
      temp = endTemp;
      pumpsOn = false;
      fanSpeed = 0;
      setRods(1);
      rodNow = [1, 1, 1, 1];
      showText("5");
    }
    return;
  }

  moveRods();
  moveNeutrons();
  checkHits();
  updateAtoms();

  // spare neutrons so the reaction doesnt just die and leave you sitting there
  if (chapter == "1") {
    // none here
  } else if (chapter == "2" && started == false) {
    // wait for the click
  } else if (spareOn == true) {
    spareTimer = spareTimer + 1;
    if (spareTimer >= 180) {
      spareTimer = 0;
      addSpareNeutron();
    }
  }

  // cooling. 0.003 is a magic number, bigger = colder
  if (pumpsOn == true) {
    temp = temp - (temp - 290) * 0.003;
  } else {
    temp = temp + 2; // decay heat, nothing carries it away
  }

  chapterRules();
}

function moveRods() {
  for (var i = 0; i < 4; i++) {
    var want = rodDepth;
    var speed = 0.02;
    if (scrammed == true) {
      want = 1;
      speed = 0.05; // SLAM
    } else if (rodJammed == true && i == 1) {
      want = 0.5;
    }
    if (rodNow[i] < want) {
      rodNow[i] = rodNow[i] + speed;
      if (rodNow[i] > want) {
        rodNow[i] = want;
      }
    } else if (rodNow[i] > want) {
      rodNow[i] = rodNow[i] - speed;
      if (rodNow[i] < want) {
        rodNow[i] = want;
      }
    }
  }
}

function moveNeutrons() {
  // backwards!! if you go forwards splice skips one and i lost an hour to that
  for (var i = neutrons.length - 1; i >= 0; i--) {
    var n = neutrons[i];
    n.x = n.x + n.vx;
    n.y = n.y + n.vy;

    if (chapter == "1") {
      // no bouncing here, they just leave
      if (n.x < -30 || n.x > 750 || n.y < -30 || n.y > 630) {
        neutrons.splice(i, 1);
      }
    } else {
      if (n.x < 6) {
        n.x = 6;
        n.vx = -n.vx;
      } else if (n.x > 714) {
        n.x = 714;
        n.vx = -n.vx;
      }
      if (n.y < 46) {
        n.y = 46;
        n.vy = -n.vy;
      } else if (n.y > 594) {
        n.y = 594;
        n.vy = -n.vy;
      }
    }
  }
}

function checkHits() {
  for (var i = neutrons.length - 1; i >= 0; i--) {
    var n = neutrons[i];
    var dead = false;

    // did a rod eat it
    for (var r = 0; r < 4; r++) {
      var bottom = 40 + rodNow[r] * 540;
      if (rodNow[r] > 0 && n.x > rodX[r] - 12 && n.x < rodX[r] + 12 && n.y < bottom) {
        dead = true;
      }
    }

    // did it hit an atom
    if (dead == false) {
      for (var a = 0; a < atoms.length; a++) {
        var atom = atoms[a];
        var hitSize = 30;
        if (chapter == "1") {
          hitSize = 110; // hes huge
        }
        if (atom.state == "whole") {
          // pythagoras!!! finally used it for something
          var dx = n.x - atom.x;
          var dy = n.y - atom.y;
          var distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < hitSize) {
            atom.state = "splitting";
            atom.timer = 0;
            dead = true;
            break;
          }
        }
      }
    }

    if (dead == true) {
      neutrons.splice(i, 1);
    }
  }
}

function updateAtoms() {
  var slow = 1;
  if (chapter == "1") {
    slow = 6; // slow motion
  }

  for (var i = 0; i < atoms.length; i++) {
    var atom = atoms[i];

    if (atom.state == "splitting") {
      atom.timer = atom.timer + 1;
      // 10 frames of wobble then 10 of peanut then SNAP
      if (atom.timer >= 20 * slow) {
        atom.state = "gone";
        atom.timer = 0;
        playPop();
        addNeutron(atom.x, atom.y);
        addNeutron(atom.x, atom.y);
        if (chapter != "1") {
          temp = temp + 75;
        } else {
          didSplit = true;
        }
      }
    } else if (atom.state == "gone") {
      atom.timer = atom.timer + 1;
      if (chapter == "1") {
        if (atom.timer >= 300) {
          atom.state = "whole";
          atom.timer = 0;
        }
      } else if (atom.timer >= 180) {
        atom.state = "whole";
        atom.timer = 0;
      }
    }
  }
}


// ---------- rules for every chapter ----------

function chapterRules() {
  if (chapter == "1") {
    var guy = atoms[0];
    if (guy.state == "splitting" && guy.timer < 60) {
      say("He ate the neutron. He does not feel good");
    } else if (guy.state == "splitting") {
      say("Is he stretching?");
    } else if (guy.state == "gone") {
      say("SNAP! Two pieces, and two new neutrons");
    } else if (didSplit == true) {
      say("Do it again if you want, or press Next");
    }
    if (didSplit == true) {
      nextBtn.hidden = false;
    }

  } else if (chapter == "2") {
    if (started == true) {
      if (temp < 800) {
        say("Oh thats kinda cool");
      } else if (temp < 1600) {
        say("Ok you can stop now");
      } else {
        say("WHY IS IT NOT STOPPING");
      }
    }
    if (temp > 2850) {
      startMelt();
    }

  } else if (chapter == "3a" || chapter == "3b" || chapter == "3c") {
    if (temp > 2850) {
      startMelt();
      return;
    }

    if (temp < zoneLow) {
      say("Too cold. Pull the rods out a bit");
    } else if (temp > 2000) {
      say("WAY too hot! Rods in! RODS IN!");
    } else if (temp > zoneHigh) {
      say("Too hot. Push the rods in");
    } else {
      holdTime = holdTime + 1;
      say("Nice, keep it there");
    }

    if (holdTime >= holdNeeded) {
      if (chapter == "3a") {
        showText("3b");
      } else if (chapter == "3b" && holdPart == 1) {
        // second half, everyone went to work
        holdPart = 2;
        holdTime = 0;
        holdNeeded = 20 * 60;
        zoneLow = 400;
        zoneHigh = 900;
      } else if (chapter == "3b") {
        showText("3c");
      } else if (chapter == "3c") {
        rodJammed = false;
        showText("4");
      }
    }

  } else if (chapter == "4") {
    if (scrammed == false) {
      // dont let it melt before they press it, that would ruin the joke
      if (temp > 1500) {
        temp = 1500;
      }
    } else {
      scramTimer = scramTimer + 1;
      if (scramTimer == 180) {
        pumpsOn = false; // hehe
      } else if (scramTimer == 300) {
        say("we are so cooked");
      } else if (scramTimer == 600) {
        say("Nothing is splitting. Why is it still getting hotter??");
      } else if (scramTimer == 960) {
        say("The rods are all the way in. There is nothing left to press");
      }
      if (temp > 2850) {
        startMelt();
      }
    }

  } else if (chapter == "5") {
    if (temp > 2850) {
      startMelt();
    }
  }
}

function startMelt() {
  phase = "melt";
  notYetTimer = 0;
  meltTimer = 0;
  scramBtn.classList.remove("lit");
  say("MELTDOWN");
  playSound(meltSound, 1, 0.75); // slower so the chips sound big and scary
}

function doMelt() {
  meltTimer = meltTimer + 1;
  // 4 pictures, 1 second each
  if (meltTimer >= 240) {
    if (chapter == "2") {
      chapter = "3a";
      var hotTemp = temp;
      resetWorld(); // brings the blue rods back because the text talks about them
      temp = hotTemp; // but the panel stays in meltdown while he yells at you
      showText("3a");
    } else if (chapter == "4") {
      phase = "black";
      blackTimer = 0;
      meltSound.pause(); // total silence
      say("");
    } else {
      // NO reset here, let them look at what they did. try again does the reset
      showText("retry");
    }
  }
}


// ---------- drawing ----------

function drawEverything() {
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 1000, 600);

  if (phase == "black") {
    return;
  }

  ctx.save();
  if (phase == "melt") {
    // earthquake
    ctx.translate(Math.random() * 10 - 5, Math.random() * 10 - 5);
  }

  if (phase == "melt") {
    drawMelt();
  } else if (phase == "text" && nextThing == "retry") {
    // still melted while they read the message
    drawMelt();
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, 720, 600);
  } else {
    // the core glows a bit when its hot. i found these numbers by just trying stuff
    var hot = (temp - 290) / 2560;
    if (hot > 1) {
      hot = 1;
    } else if (hot < 0) {
      hot = 0;
    }
    ctx.fillStyle = "rgb(" + Math.round(hot * 130) + "," + Math.round(hot * 35) + ",0)";
    ctx.fillRect(0, 0, 720, 600);

    drawAtoms();
    drawNeutrons();
    if (chapter != "1" && chapter != "2") {
      drawRods();
    }
    if (phase == "text") {
      // make it darker so you can read the text box
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(0, 0, 720, 600);
    }
  }

  // line around the core
  ctx.strokeStyle = "#5a0010";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 716, 596);

  drawPanel();
  ctx.restore();

  // red flashing for the alarm
  if (chapter == "4" && phase == "play" && scrammed == false) {
    var red = 0.15 + Math.sin(frame / 12) * 0.12;
    ctx.fillStyle = "rgba(237,28,36," + red + ")";
    ctx.fillRect(0, 0, 720, 600);
  }
}

function drawAtoms() {
  var big = 1;
  var slow = 1;
  if (chapter == "1") {
    big = 4;
    slow = 6;
  }

  for (var i = 0; i < atoms.length; i++) {
    var atom = atoms[i];

    if (atom.state == "whole") {
      drawPic("atom", atom.x, atom.y, 60 * big);

    } else if (atom.state == "splitting" && atom.timer < 10 * slow) {
      var shakeX = Math.random() * 4 - 2;
      var shakeY = Math.random() * 4 - 2;
      drawPic("wobble", atom.x + shakeX, atom.y + shakeY, 75 * big);

    } else if (atom.state == "splitting") {
      drawPic("peanut", atom.x, atom.y, 112 * big);

    } else if (atom.state == "gone" && atom.timer < 30 * slow) {
      // the two pieces fly apart and fade out
      var t = atom.timer / slow;
      ctx.globalAlpha = 1 - t / 30;
      // 28 and 36 is where they are inside the peanut picture, so it doesnt jump
      drawPic("chunk_big", atom.x - (28 + t * 1.5) * big, atom.y, 57 * big);
      drawPic("chunk_small", atom.x + (36 + t * 2) * big, atom.y + 4 * big, 39 * big);
      ctx.globalAlpha = 1;
    }
  }
}

function drawNeutrons() {
  for (var i = 0; i < neutrons.length; i++) {
    if (chapter == "1") {
      drawPic("neutron", neutrons[i].x, neutrons[i].y, 36);
    } else {
      drawPic("neutron", neutrons[i].x, neutrons[i].y, 12);
    }
  }
}

function drawRods() {
  ctx.lineWidth = 3;
  ctx.strokeStyle = "black";

  for (var i = 0; i < 4; i++) {
    ctx.fillStyle = "#3F48CC";
    ctx.fillRect(rodX[i] - 12, 40, 24, rodNow[i] * 540);
    ctx.strokeRect(rodX[i] - 12, 40, 24, rodNow[i] * 540);
  }

  // the pink bar that holds them
  ctx.fillStyle = "#FFAEC9";
  ctx.fillRect(4, 14, 712, 28);
  ctx.strokeRect(4, 14, 712, 28);

  if (rodJammed == true) {
    ctx.fillStyle = "#ED1C24";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    ctx.fillText("JAMMED", rodX[1], 34);
  }
}

function drawMelt() {
  var which = Math.floor(meltTimer / 60) + 1;
  if (which > 4) {
    which = 4;
  }
  // picture is 720 x 433 so i put it on the floor and fill the top with the same gray
  var p = pics["melt_" + which];
  ctx.drawImage(p, 0, 167, 720, 433);
  ctx.fillStyle = "#7F7F7F";
  ctx.fillRect(0, 0, 720, 172); // after the picture so it hides the line
}

function drawPanel() {
  var name = "status_normal";
  var color = "#b5ff2e";
  if (phase == "melt" || temp > 2850) {
    name = "status_meltdown";
    color = "#ED1C24";
  } else if (temp >= 800) {
    name = "status_concerning";
    color = "#FF7F27";
  }
  ctx.drawImage(pics[name], 740, 20, 250, 246);

  if (chapter == "1") {
    return; // no heat in chapter 1 so no number
  }

  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = "bold 50px 'Arial Rounded MT Bold', Arial";
  ctx.fillText(Math.round(temp) + " C", 865, 322);

  // little bar so you can see where you are. 0 to 3000 degrees squished in 240 pixels
  ctx.fillStyle = "#333333";
  ctx.fillRect(745, 340, 240, 16);
  if (zoneHigh > 0) {
    ctx.fillStyle = "#4f8a10";
    ctx.fillRect(745 + zoneLow / 3000 * 240, 340, (zoneHigh - zoneLow) / 3000 * 240, 16);
  }
  ctx.fillStyle = "#ED1C24";
  ctx.fillRect(745 + 2850 / 3000 * 240, 340, 12, 16); // the death part
  var spot = temp;
  if (spot > 3000) {
    spot = 3000;
  }
  ctx.fillStyle = "white";
  ctx.fillRect(743 + spot / 3000 * 240, 335, 4, 26);

  // the zone and the timer
  if (zoneHigh > 0) {
    ctx.fillStyle = "white";
    ctx.font = "bold 20px 'Arial Rounded MT Bold', Arial";
    ctx.fillText("Keep it " + zoneLow + " to " + zoneHigh, 865, 392);

    ctx.fillStyle = "#333333";
    ctx.fillRect(745, 406, 240, 20);
    ctx.fillStyle = "#b5ff2e";
    ctx.fillRect(745, 406, 240 * holdTime / holdNeeded, 20);

    var left = Math.ceil((holdNeeded - holdTime) / 60);
    ctx.fillStyle = "white";
    ctx.font = "16px Arial";
    var extra = "";
    if (chapter == "3b") {
      extra = " (part " + holdPart + " of 2)";
    }
    ctx.fillText(left + " seconds to go" + extra, 865, 448);
  }

  drawPump();
}

function drawPump() {
  ctx.save();
  ctx.translate(790, 525);
  ctx.strokeStyle = "#99D9EA";
  if (pumpsOn == false) {
    ctx.strokeStyle = "#ED1C24";
  }
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(fanAngle);
  ctx.fillStyle = ctx.strokeStyle;
  // 4 blades. i dont know what ellipse does with all these numbers but it works so ye
  for (var i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(15, 0, 13, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = "left";
  ctx.font = "bold 20px 'Arial Rounded MT Bold', Arial";
  if (pumpsOn == true) {
    ctx.fillStyle = "#99D9EA";
    ctx.fillText("Pumps on", 842, 532);
  } else {
    ctx.fillStyle = "#ED1C24";
    ctx.fillText("PUMPS DEAD", 842, 532);
  }
}


// ---------- clicking stuff ----------

canvas.addEventListener("pointerdown", function (e) {
  if (phase != "play") {
    return;
  }
  // canvas can be squished on small screens so i have to un-squish the mouse
  var box = canvas.getBoundingClientRect();
  var x = (e.clientX - box.left) / box.width * 1000;
  var y = (e.clientY - box.top) / box.height * 600;
  if (x > 720) {
    return; // thats the panel
  }

  if (chapter == "1") {
    if (atoms[0].state == "whole" && neutrons.length == 0) {
      // comes from the side you clicked on and flies right at him
      var startX = 0;
      if (x > 360) {
        startX = 720;
      }
      var dx = 360 - startX;
      var dy = 320 - y;
      var distance = Math.sqrt(dx * dx + dy * dy);
      neutrons.push({ x: startX, y: y, vx: dx / distance * 3, vy: dy / distance * 3 });
    }
  } else if (chapter == "2") {
    if (started == false) {
      started = true;
      addNeutron(x, Math.max(y, 50));
    }
  } else if (chapter == "5") {
    addNeutron(x, Math.max(y, 50));
  }
});

slider.addEventListener("input", function () {
  setRods(Number(slider.value)); // Number() because it gives you a STRING for some reason
});

scramBtn.addEventListener("click", function () {
  playSound(buttonSound, 1, 0.8);
  if (chapter != "4" && chapter != "5") {
    sayNotYet();
    return;
  }
  if (phase != "play") {
    return;
  }
  if (chapter == "4") {
    if (scrammed == false) {
      scrammed = true;
      spareOn = false;
      setRods(1);
      scramBtn.classList.remove("lit");
      scramBtn.classList.add("pressed");
      say("we are so back");
    } else if (scramTimer > 300) {
      // people WILL spam it
      scramClicks = scramClicks + 1;
      if (scramClicks == 1) {
        say("You already pressed it. It worked. Thats the problem");
      } else if (scramClicks == 4) {
        say("Pressing it harder does not help");
      } else if (scramClicks == 10) {
        say("ok the button is fine leave it alone");
      }
    }
  } else if (chapter == "5") {
    // in free play you can turn it off again
    if (scrammed == false) {
      scrammed = true;
      spareOn = false;
      setRods(1);
      scramBtn.classList.add("pressed");
      say("SCRAM! Press it again to get the slider back");
    } else {
      scrammed = false;
      spareOn = true;
      scramBtn.classList.remove("pressed");
      say("Slider works again");
    }
  }
});

nextBtn.addEventListener("click", nextClicked);

pumpBtn.addEventListener("click", function () {
  if (pumpsOn == true) {
    pumpsOn = false;
    say("Pumps off. Now nothing takes the heat away");
  } else {
    pumpsOn = true;
    say("Pumps on");
  }
});

jamBtn.addEventListener("click", function () {
  if (rodJammed == true) {
    rodJammed = false;
    say("Rod 2 is fixed");
  } else {
    rodJammed = true;
    say("Rod 2 is stuck halfway");
  }
});

resetBtn.addEventListener("click", function () {
  startChapter("5");
});


soundBtn.addEventListener("click", function () {
  if (soundOn == true) {
    soundOn = false;
    soundBtn.textContent = "Sound off";
    fanSound.pause();
    meltSound.pause();
    alarmSound.pause();
  } else {
    soundOn = true;
    soundBtn.textContent = "Sound on";
  }
});

// the game freezes when you switch tabs but the fan kept going forever lol
document.addEventListener("visibilitychange", function () {
  if (document.hidden == true) {
    fanSound.pause();
    meltSound.pause();
    alarmSound.pause();
  }
});


// ---------- the loop ----------

var lastTime = 0;
var leftover = 0;

function loop(now) {
  // on my friends 144hz screen the game went super fast so now it saves up time
  // and only does a step when 1/60 of a second passed
  leftover = leftover + (now - lastTime);
  lastTime = now;
  if (leftover > 100) {
    leftover = 100; // if you switch tabs it would do like 5000 steps at once
  }
  while (leftover >= 1000 / 60) {
    leftover = leftover - 1000 / 60;
    doOneStep();
  }

  updateButtons();
  drawEverything();
  requestAnimationFrame(loop);
}

function startGame() {
  chapter = "1";
  resetWorld();
  hideRods();
  updateButtons();
  showText("intro");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}
