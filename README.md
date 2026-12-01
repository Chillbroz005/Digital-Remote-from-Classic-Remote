# Magicool IR Remote

Android remote for phones that expose a built-in IR blaster through Android's
`ConsumerIrManager`. The app uses a local WebView and the pinned irtxrx encoders.

Download the APK ZIP from the latest successful [Android build](https://github.com/Chillbroz005/Digital-Remote-from-Classic-Remote/actions/workflows/android.yml),
then extract and install the APK. GitHub requires sign-in for Actions artifact downloads.

1. Start with the AC off, point the phone at it, and try each **Protocol tests**
   button separately. Use the original remote to restore the starting state
   between tests if needed.
2. If the AC responds, select that profile under **Remote controls** and test
   temperature, fan, swing, and mode. The 168-bit profiles use a power toggle.
3. Check **Last IR frame** for the payload, carrier, duration count, and header.
   Android's successful return only confirms that the API accepted the call.

## Encoders

All profiles send one LSB-first frame at a configured 38 kHz. The standard
Whirlpool carrier is specified by IRremoteESP8266. The 38 kHz carrier for the
two Magicool profiles is a test setting since the library's demodulated
captures provide pulse envelopes without a carrier measurement.

| Profile | Header mark/space (µs) | Bit mark; one/zero space (µs) | Payload |
| --- | --- | --- | --- |
| Magicool | 3346/1350 | 580; 1064/320 | 14 bytes, WLP signature, byte sum modulo 256 |
| Magicool, alternate timing | 3370/1365 | 580; 1003/250 | Same WLP frame, zero remote state bytes and final 600 µs mark |
| Magicool2 | 8514/4240 | 550; 1650/540 | 15 bytes, 0x56 signature, nibble sum |
| Whirlpool | 8950/4484 | 597; 1649/533 | 21 bytes in 6/8/7-byte sections, 7920 µs section spacing and two XOR checksums |

[irtxrx](https://github.com/0xPiyush/irtxrx) documents 112-bit frames on some
MarQ and Indian-market Kelvinator remotes. That makes those specific remotes
candidates for the same profile. Brand-wide compatibility and compatibility
with the target AC require a physical test or a matching capture.

The alternate 112-bit profile uses the 38 kHz waveform reported working on
another Magicool unit in [IRremoteESP8266 discussion #2193](https://github.com/crankyoldgit/IRremoteESP8266/discussions/2193).
Its test buttons use the published 24 °C power frames.

To identify your own remote, record raw captures from its Power On and Power
Off buttons with an external IR receiver, for example an ESP32 with a 38 kHz
demodulating receiver and [IRrecvDumpV3](https://github.com/crankyoldgit/IRremoteESP8266/tree/master/examples/IRrecvDumpV3).
Save the serial output including the raw timings. Android's ConsumerIrManager
can transmit IR. Capturing an original remote requires receiver hardware.

## Carrier finder

Start with the AC off. **Scan all profiles** tries all five built-in profiles,
using frequencies from 36 to 42 kHz in 500 Hz steps within Android's reported
ranges. At most 65 trials run, with one command every two seconds. The three
Magicool profiles send Power On. The two 168-bit profiles send Power Toggle.
You can also scan one selected profile.

Tap **Stop** if the AC responds. Turn it off with its original remote before
retrying the displayed profile and carrier. **Use for remote controls**
applies the selected carrier to that profile for the current session.

## Timers

Both 168-bit profiles provide set and cancel buttons for on/off clock timers.
The app sends the phone's local clock and both timer settings directly to the
AC. Timer state is tracked for the current app session. The two Magicool
encoders have no mapped timer fields, so those profiles cannot send native
timer commands.

## Build

Run `npm ci`, `npm test`, and `npm run build`, then `gradle assembleDebug`
with Gradle 8.9, Java 17, and Android SDK 35. GitHub Actions runs the same
sequence and uploads the debug-signed APK.

## Research tests (AC-210 visual match)

The separate research panel tries ten 112-bit candidate state/display combinations from [issue #2204](https://github.com/crankyoldgit/IRremoteESP8266/issues/2204) and three independently recorded SmartIR Cool 24°C samples (1540, 1541, 1542). The independent encoder uses MSB-first wire bytes; it may produce the same waveform as the existing normalized encoder for matching settings. None is confirmed for IDU 42294. The SmartIR source models differ from this AC and their carrier is not recorded; use 38 kHz as a candidate. Source: https://github.com/smartHomeHub/SmartIR/tree/master/codes/climate (MIT notice in SMARTIR-LICENSE.txt). Only selected power/cooling samples are included, not a full control database.

Try the default single-frame scan first, then selected repeats (1–3), gaps (20/40/80 ms), timing scales (90/100/110%), and supported carriers within 30–60 kHz. The scan uses one trial every five seconds and stops in the background. Stop on any AC response and restore state using the original remote before retrying. Do not repeatedly power-cycle the compressor. Raw replay accepts alternating mark/space durations in microseconds, starting with a mark; the final idle space is discarded. The exact protocol and carrier require a hardware capture if these candidates fail.
