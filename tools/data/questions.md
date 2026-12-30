The questions on the specifications page. The ones with a star are on the home
page too.

## * Is it really free?
Yes, under the MIT license, for commercial products as well. HIDMaestro will never become paid, freemium or early access behind a paywall.

## * Does it install a kernel driver?
Most profiles on x64 run on HIDMaestro's own driver, which stays in user mode, and nothing goes into the kernel. Composite devices, such as a DualSense with its sound, and every profile on ARM64 use the host controller of usbip-win2, a signed kernel-mode driver. HIDMaestro carries it and installs it the first time it is needed.

## * Does Windows have to be in test mode?
No. HIDMaestro makes a certificate on the PC and signs its driver with it. Your users change no setting of Windows.

## * Can I add a controller that is not in the catalog?
Yes, and without code. Write a JSON profile, or point the [Profile Extractor](/docs/profiles/profile-extractor/) at a controller on your PC and get one back.

## * Does it work with Steam?
Yes. Steam takes each controller for the hardware its profile names. The Steam Deck and both Steam Controllers are filed under Valve's own hardware.

## * Can two programs use it on one PC?
Yes, when both are built on 2.0 or newer. Each keeps its own controllers. A program built on 1.x removes every HIDMaestro device on the PC when it starts, so it has to move to a newer version.

## * Does it run on Windows on ARM?
Yes, on Windows 11, with every profile. The release has an ARM64 ZIP, and your program needs no change.

## * Can anti-cheat see it?
Yes. Kernel-level anti-cheat can detect a virtual device, and HIDMaestro does not hide one. What is allowed is up to the makers of each game.

## Does the GameCube adapter work with Dolphin and Slippi?
Yes. Both open it through libusb after BindWinUsb(), and no Zadig is needed. The official SDL3 build for Windows comes without libusb and lists no adapter, real or virtual.

## Can I use a language other than C#?
Yes, if it reaches a .NET 10 assembly. JoystickGremlinEx drives the SDK from Python, and hidmaestro-rs from Rust.

## * Can I learn C# with it, or teach it?
Yes. [Twelve lessons and two projects](/education/) go from the first line of a program to first college courses. They are free and run in the browser, without an account. On a Windows PC the same programs run on HIDMaestro, and Windows lists the controller.

## * How do I remove it?
Run HIDMaestroUninstall.exe from the ZIP. With --preview it lists what would go and changes nothing. While another program that uses HIDMaestro runs, it stops and names that program.
