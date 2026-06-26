# Quiz Sound Effects

This directory contains sound effects for the quiz experience.

## Sound Files Needed

Place the following sound files in this directory:

- `correct.mp3` - Correct answer sound (positive, uplifting chord)
- `incorrect.mp3` - Incorrect answer sound (gentle error tone)
- `completion.mp3` - Quiz completion sound (celebratory fanfare)
- `streak.mp3` - Streak achievement sound (ascending notes)
- `hint.mp3` - Hint revealed sound (soft chime)
- `timeout.mp3` - Timer warning sound (descending urgency)

## Sound Specifications

- **Format**: MP3 or M4A for cross-platform compatibility
- **Duration**: 0.2-0.5 seconds for quick feedback
- **Volume**: Normalized to -3dB to prevent clipping
- **Quality**: 128kbps bitrate (balance between quality and file size)

## Web Audio Fallback

If sound files are not available, the app will use Web Audio API to generate synthesized tones as a fallback.

## Usage

Sound effects are managed by `quizSoundManager` in `/src/utils/quizSoundManager.ts`