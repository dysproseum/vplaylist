var canvas,
    ctx,
    source,
    context,
    analyser,
    fbc_array,
    bar_count,
    bar_pos,
    bar_width,
    bar_height;

// Custom settings for EQ size.
var fft_size = 128,
    bar_spacing = 3;
    bar_fill = "#cccccc";
bar_width = 4;

function InitEqualizer() {
            if (typeof(context) === "undefined") {
                context = new AudioContext();
            }
            if (typeof(analyser) === "undefined") {
                analyser = context.createAnalyser();

		analyser.fftSize = fft_size;
		bar_count = analyser.frequencyBinCount;

                canvas = document.getElementById("canvas");
                ctx = canvas.getContext("2d");
                //source = context.createMediaElementSource(player);
                //canvas.width = window.innerWidth * 0.80;
                //canvas.height = window.innerHeight * 0.60;

		// branch off source created in InitPanner().
                source.connect(analyser);

		// no need for output since it is managed through gainNode.
		// analyser.connect(context.destination);
            
		FrameLooper();
            }
}

function FrameLooper() {
    window.RequestAnimationFrame =
        window.requestAnimationFrame(FrameLooper) ||
        window.msRequestAnimationFrame(FrameLooper) ||
        window.mozRequestAnimationFrame(FrameLooper) ||
        window.webkitRequestAnimationFrame(FrameLooper);

    fbc_array = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(fbc_array);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = bar_fill;

    for (var i = 0; i < bar_count; i++) {
        bar_pos = i * (bar_width + bar_spacing);
        bar_height = -(fbc_array[i] / 2);

        ctx.fillRect(bar_pos, canvas.height, bar_width, bar_height);
    }
}
