const debug = false;
const events = 'abort canplay canplaythrough durationchange emptied encrypted ended error interruptbegin interruptend loadeddata loadedmetadata loadstart mozaudioavailable pause play playing progress ratechange seeked seeking stalled suspend timeupdate volumechange waiting';
var player;
var state;
var counter;
var framerate = 0;
var range;
var seeking = false;
var resizeListener;
var gainNode;

function addListenerMulti(el, s, fn) {
    s.split(' ').forEach(e => el.addEventListener(e, fn, false));
}

videoEndedListener = function () {
	var url = window.location.href;
	var urlParams = new URLSearchParams(window.location.search);
	const imm_index = urlParams.get('index');
	const count = document.querySelector('input[name=vid_count]');
	var mod_index = imm_index;

	var loop = document.querySelector('input[name=vid_loop]');
	if (loop.checked == true) {
		return;
	}

	var autoplay = document.querySelector('input[name=vid_autoplay]');
	if (autoplay.checked == false) {
		var play = document.querySelector("#player-play");
		play.classList.remove("pressed");
		return;
	}
	else {
		urlParams.set('autoplay', 1);
		if (use_ajax == false) {
			mod_index++;
		}
	}

	var shuffle = document.querySelector('input[name=vid_shuffle]');
	if (shuffle.checked == false) {
		urlParams.set('shuffle', 0);
	}
	else {
		urlParams.set('shuffle', 1);
		if (use_ajax == false) {
			mod_index = Math.floor(Math.random() * count.value);
		}
	}

	var repeat = document.querySelector('input[name=vid_repeat]');
	if (parseInt(mod_index) >= parseInt(count.value)) {
		if (repeat.checked == true) {
			urlParams.set('repeat', 1);
			if (use_ajax == false) {
				mod_index = 0;
			}
		}
		else {
			urlParams.set('repeat', 0);
			return;
		}
	}

	var muted = document.querySelector('input[name=vid_muted]');
	if (muted.checked == true) {
		urlParams.set('muted', 1);
	}
	else {
		urlParams.set('muted', 0);
	}

	urlParams.set('index', mod_index);
	if (use_ajax == false) {
		window.location.search = urlParams.toString();
        }

	// Load next video via ajax.
	getNextVideo();
};

getNextVideo = function() {
	var urlParams = new URLSearchParams(window.location.search);
	const mod_index = urlParams.get('index');
	var shuffle = document.querySelector('input[name=vid_shuffle]');
	var repeat = document.querySelector('input[name=vid_repeat]');

	var stateObj = '';
	var newUrl = "/vplaylist/index.php?" + urlParams.toString();
        window.history.pushState(stateObj, "vplaylist", newUrl);

	const collection = urlParams.get('collection');
	var ajaxUrl = '/vplaylist/getnextvideo.php?collection=' + collection + '&index=' + mod_index;
	if (shuffle.checked == true) {
		ajaxUrl += '&shuffle=1';
	}
	if (repeat.checked == true) {
		ajaxUrl += '&repeat=1';
	}
	state.innerHTML = 'LOADING...';
	loadDoc(ajaxUrl);

}

videoPlayingListener = function() {
	// We can't unmute the player before user interacts.

	var play = document.querySelector("#player-play");
	play.classList.add("pressed");

	var vidspeed = document.getElementById("vidspeed");
	player.playbackRate = vidspeed.value;
};

timeUpdateListener = function() {
	// Support input[type=range]
	if (!seeking) {
		range.value = player.currentTime;
		range.max = player.duration;
	}

	var height = '';
	if (vidHeight != 0) {
		height = vidHeight + "p";
	}

	if (player.getVideoPlaybackQuality) {
		var q = player.getVideoPlaybackQuality();
		var dropped = q.droppedVideoFrames;
		var total = q.totalVideoFrames;
		var pcnt = 0;
		if (total > 0) {
			pcnt = (dropped / total * 100).toFixed(2);
		}
		var frames = framerate;
		if (!Number.isInteger(framerate)) {
			frames = frames.toFixed(2);
		}
		frames += "fps";
	}

	state.hidden = false;
	state.innerHTML = frames + " " + height + " " + pcnt + "%"; // +  dropped + "/" + total;

	counter.innerHTML = secondsToClockTime(player.currentTime);
};

addListener = function() {
	player = document.querySelector('video');
	state = document.getElementById("player-status");
	counter = document.getElementById("player-time");
	if (player) {
		console.log("got player");
		if (player.duration) {
			console.log("player duration: " + player.duration);

			// Safe to add listeners.
			player.addEventListener('playing', videoPlayingListener);
			player.addEventListener('ended', videoEndedListener);
			player.addEventListener('timeupdate', timeUpdateListener);

			if (debug) {
				addListenerMulti(player, events, function(e) {
					console.log(e.type);

	                                var y = document.createElement('span');
	                                //y.innerHTML = " " + e.type;
					state.append(y);

	                                setTimeout(function() {
					  //x.hidden = true;
	                                  //state.removeChild(y);
					}, 2500);
				});
			}

			return true;
		}
	}

	return false;
}

function waitForVideo() {
	console.log('waitForVideo');

	// get volume cookie on page load and set slider values.
	volume = getCookie("volume");
	volslider.value = volume;
	volvalue.innerText = volume;

	var result = addListener();
	// happens before video is loaded
	if (!result) {
		setTimeout(function() {
			waitForVideo();
		}, 1000);
	}
	else {
		// only works if user has already interacted with document
		// will have to start muted and init on first click?
		// InitPanner();
	}
}

function volumeChange(val) {
  console.log("volume change: " + val);
  volvalue.innerText = val;

  // set cookie
  document.cookie = "volume=" + val;

  var mute_button = document.querySelector('input[name=vid_muted]');
  if (mute_button.checked) {
	return;
  }
  if (gainNode) {
    gainNode.gain.value = parseInt(val) / 100;
  }
}

function InitPanner() {
	if (context) {
		console.log("no context");
	  return;
	}
	// for cross browser
	const AudioContext = window.AudioContext || window.webkitAudioContext;
	const audioCtx = new AudioContext();
	context = new AudioContext();

	// load some sound
	const audioElement = document.querySelector('audio');
	//const track = context.createMediaElementSource(audioElement);
	source = context.createMediaElementSource(player);

	// panning
	const pannerOptions = {pan: 0};
	const panner = new StereoPannerNode(context, pannerOptions);

	const pannerControl = document.getElementById("panner");
	pannerControl.addEventListener('input', function() {
		panner.pan.value = this.value;
	}, false);

	// volume
	gainNode = context.createGain();

	// try and set starting value from volslider
	var mute_button = document.querySelector('input[name=vid_muted]');
	if (mute_button.checked) {
		gainNode.gain.value = 0;
	}
	else {
		gainNode.gain.value = parseInt(volslider.value) / 100;
	}

	// connect our graph
	source.connect(gainNode).connect(panner).connect(context.destination);

	// must happen after panner is initialized
	InitEqualizer();
}

window.onload = function(){
	waitForVideo();

	// Define onclick functions.
	var mute_button = document.querySelector('input[name=vid_muted]');
	if (mute_button == null) {
		return;
	}
	mute_button.onclick = function(obj) {
		// Maintain volume in volslider.
		// Toggle muted cookie value.
		var muted = obj.srcElement.checked ? true : false;
		if (muted) {
			document.cookie = "muted=1";
			gainNode.gain.value = 0;
		}
		else {
			document.cookie = "muted=0";
			gainNode.gain.value = volslider.value / 100;
		}
	};
	var muted = getCookie("muted");
	if (muted == "1") {
	  mute_button.checked = true;
	}

	var loop_button = document.querySelector('input[name=vid_loop]');
	loop_button.onclick = function(obj) {
		var video = document.querySelector("video");
		video.loop = obj.srcElement.checked ? true : false;
	};

	var shuffle = document.querySelector('input[name=vid_shuffle]');
	shuffle.onclick = function(obj) {
		var autoplay = document.querySelector("input[name=vid_autoplay]");
		if (obj.srcElement.checked) {
			autoplay.checked = true;
		}
	};

	var rec = document.querySelector("#player-rec");
	var play = document.querySelector("#player-play");
	var stop = document.querySelector("#player-stop");
	var prev = document.querySelector("#player-prev");
	var next = document.querySelector("#player-next");
	var pause = document.querySelector("#player-pause");

	rec.addEventListener("mousedown", function() {
		if (play.classList.contains("pressed")) {
			return false;
		}
		if (pause.classList.contains("pressed")) {
			return false;
		}

		var urlParams = new URLSearchParams(window.location.search);
		var index = urlParams.get('index');
		var collection = urlParams.get('collection');
		window.location.href="editor.php?player_collection=" + collection + "&player_id=" + index;
	});

	play.addEventListener("mousedown", function() {
		// works but how to account for autoplay?
		InitPanner();

		this.classList.add("pressed");
		if (!pause.classList.contains("pressed")) {
			// We can't unmute the player before user interacts.
			// player.muted = false;
			player.play();
		}
		prev.classList.remove("pressed");
		clearInterval(prevInterval);
		if (next.classList.contains("pressed")) {
			next.classList.remove("pressed");
			player.playbackRate = 1;
		}
	});

	stop.addEventListener("mousedown", function() {
		player.pause();
		player.currentTime = 0;
		play.classList.remove("pressed");
		this.classList.add("pressed");
		prev.classList.remove("pressed");
		clearInterval(prevInterval);
		next.classList.remove("pressed");
		setTimeout(function() {
			stop.classList.remove("pressed");
		}, 500);
	});

	var rew = false;
	var prevTimer;
	var prevInterval;
	prev.addEventListener("mousedown", function(e) {
		// no right click.
		if (e.button == 2) {
			return false;
		}
		if (!play.classList.contains("pressed")) {
			//getPreviousVideo();
			return;
		}

		this.classList.toggle("pressed");
		if (next.classList.contains("pressed")) {
			next.classList.remove("pressed");
			clearTimeout(nextTimer);
			player.playbackRate = 1;
		}

		if (this.classList.contains("pressed")) {
			// setInterval
			prevTimer = setTimeout(function() {
				rew = true;
				player.pause();
				play.classList.remove("pressed");
				player.currentTime--;
				prevInterval = setInterval(function() {
					player.pause();
					player.currentTime--;
				}, 500);
			}, 1000);
		}
		else {
			// clearInterval
			clearInterval(prevInterval);
		}
	});
	prev.addEventListener("mouseup", function() {
		this.classList.remove("pressed");
		clearTimeout(prevTimer);
		clearInterval(prevInterval);
		if (rew) {
			rew = false;
			player.play();
		}
		else {
			player.currentTime = 0;
		}
		play.classList.add("pressed");
	});

	var ffwd = false;
	var nextTimer;
	next.addEventListener("mousedown", function(e) {
		// no right click.
		if (e.button == 2) {
			return false;
		}
		if (!play.classList.contains("pressed")) {
			//getNextVideo();
			return;
		}

		this.classList.toggle("pressed");
		if (prev.classList.contains("pressed")) {
			prev.classList.remove("pressed");
			clearTimeout(prevTimer);
			clearInterval(prevInterval);
			player.play();
		}

		if (this.classList.contains("pressed")) {
			nextTimer = setTimeout(function() {
				ffwd = true;
				play.classList.remove("pressed");
				player.playbackRate = 2;
			}, 1000);
		}
		else {
			ffwd = false;
			play.classList.add("pressed");
			player.playbackRate = 1;
		}
	});
	next.addEventListener("mouseup", function(e) {
		this.classList.remove("pressed");
		clearTimeout(nextTimer);
		if (ffwd) {
			ffwd = false;
			player.playbackRate = 1;
		}
		else {
			getNextVideo();
		}
		play.classList.add("pressed");
	});

	pause.addEventListener("mousedown", function(e) {
		// no right click.
		if (e.button == 2) {
			return false;
		}
		this.classList.toggle("pressed");
		if (this.classList.contains("pressed")) {
			player.pause();
		}
		else if (play.classList.contains("pressed")) {
			player.play();
		}
	});

	var body = document.querySelector("body");
	body.addEventListener("keydown", function(e) {
		if (e.target.nodeName == "INPUT" && e.target.type == "text") {
			console.log(e.srcElement);
			return false;
		}
		if (debug) {
			console.log(e);
		}

		var oneFrame = 0.06;
		if (framerate > 0) {
			oneFrame = 1 / framerate;
		}

		switch (e.code) {
		  case "Space":
			pause.classList.toggle("pressed");
			if (pause.classList.contains("pressed")) {
				player.pause();
			}
			else if (play.classList.contains("pressed")) {
				player.play();
			}
			e.preventDefault();
			break;

		  case "KeyM":
			e.preventDefault();
			mute_button.checked = !mute_button.checked;
			if (!gainNode) {
			  return;
			}
			if (!mute_button.checked) {
			  gainNode.gain.value = volslider.value / 100;
			}
			else {
			  gainNode.gain.value = 0;
			}
			break;

		  case "ArrowUp":
			e.preventDefault();
			volslider.value++;
			volumeChange(volslider.value);
			break;

		  case "ArrowDown":
			e.preventDefault();
			volslider.value--;
			volumeChange(volslider.value);
			break;

		  case "ArrowLeft":
			player.currentTime -= 5;
			e.preventDefault();
			break;

		  case "ArrowRight":
			player.currentTime += 5;
			e.preventDefault();
			break;

		  case "Comma":
			if (player.paused) {
				player.currentTime -= oneFrame;
			}
			e.preventDefault();
			break;

		  case "Period":
			if (player.paused) {
				player.currentTime += oneFrame;
			}
			e.preventDefault();
			break;
		}
	});

	var canvas = document.getElementById("canvas");
	canvas.addEventListener("click", function() {
		// InitEqualizer();
	});

	var volslider = document.getElementById("volslider");
	var volvalue = document.getElementById("volvalue");
	volslider.addEventListener("input", function(e) {
		// volslider should affect the gain, not the player
		volumeChange(this.value);
	});

	var pan = document.getElementById("panner");
	pan.addEventListener("click", function(e) {
		// InitPanner();
	});

	var vidspeed = document.getElementById("vidspeed");
	var speedvalue = document.getElementById("speedvalue");
	vidspeed.addEventListener("input", function(e) {
		player.playbackRate = this.value;
		speedvalue.innerHTML = parseFloat(this.value).toFixed(1) + "x";
	});

	range = document.getElementById("seek_range");
	range.addEventListener("mousedown", function() {
		seeking = true;
	});
	range.addEventListener("mouseup", function() {
		seeking = false;
	});
	range.addEventListener("input", function(e) {
		player.currentTime = this.value;
		counter.innerHTML = secondsToClockTime(this.value);
	});

	var backlight = document.getElementById("player-backlight");
	backlight.addEventListener("click", function() {
		body.classList.toggle('backlight');
	});

	resizeListener = function(e) {
		if (body.classList.contains("fixed-supernav")) {
	                const header = 48;
			const footer = 48;
			const padding = 125;
			const height = window.innerHeight - header - footer - padding;
			player.style.height = height + "px";
		}
	};
	window.addEventListener("resize", resizeListener);

	var mode = document.getElementById("player-mode");
	mode.addEventListener("click", function() {
		body.classList.toggle('fixed-supernav');
		if (body.classList.contains('fixed-supernav')) {
			resizeListener();
		}
		else {
			player.style.height = null;
		}
	});

	var maximize = document.getElementById("maximize");
	maximize.addEventListener("click", function() {
		toggleFullscreen();
	});
};
