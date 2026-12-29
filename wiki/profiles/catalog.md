# All 344 profiles

*Every device that ships with HIDMaestro, by kind and maker.*

Pass the ID to `ctx.GetProfile(...)`. The name links to the profile's JSON file.

247 of them can be created as they are. The other 97, marked **no descriptor**, carry a device's names and IDs. `CreateController` throws `HMProfileException` for those until the profile has a descriptor. If you own the device, the [profile extractor](profile-extractor.md) reads it from the hardware.

## Keyboards

| Device | Profile ID | VID:PID | Bus |
|---|---|---|---|
| [8BitDo Retro Mechanical Keyboard](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/8bitdo/retro-mechanical-keyboard.json) | `8bitdo-retro-mechanical-keyboard` | `2DC8:5201` | USB |
| [Apple Keyboard A1243](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/apple/keyboard-a1243.json) | `apple-keyboard-a1243` | `05AC:0250` | USB |
| [Apple Magic Keyboard A1644 (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/apple/magic-keyboard-a1644.json) | `apple-magic-keyboard-a1644` | `05AC:0267` | USB |
| [Apple Magic Keyboard with Touch ID and Numeric Keypad (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/apple/magic-keyboard-touch-id-numeric.json) | `apple-magic-keyboard-touch-id-numeric` | `05AC:029F` | USB |
| [Apple Wireless Keyboard (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/apple/wireless-keyboard.json) | `apple-wireless-keyboard` | `05AC:0256` | Bluetooth |
| [Cherry G83 (RS 6000)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/cherry/g83-rs6000.json) | `cherry-g83-rs6000` | `046A:0011` | USB |
| [Cherry KC 6000 Slim](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/cherry/kc-6000-slim.json) | `cherry-kc-6000-slim` | `046A:0113` | USB |
| [Cherry Strait 3.0](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/cherry/strait-3.json) | `cherry-strait-3` | `046A:0180` | USB |
| [Cooler Master CK352](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/cooler-master/ck352.json) | `cooler-master-ck352` | `2516:017F` | USB |
| [Corsair K55 RGB PRO XT](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/k55-rgb-pro-xt.json) | `corsair-k55-rgb-pro-xt` | `1B1C:1BA1` | USB |
| [Corsair K70 RGB MK.2 Low Profile](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/k70-rgb-mk2-low-profile.json) | `corsair-k70-rgb-mk2-low-profile` | `1B1C:1B55` | USB |
| [Corsair K70 RGB RAPIDFIRE](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/k70-rgb-rapidfire.json) | `corsair-k70-rgb-rapidfire` | `1B1C:1B38` | USB |
| [Corsair K95 RGB Platinum XT](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/k95-rgb-platinum-xt.json) | `corsair-k95-rgb-platinum-xt` | `1B1C:1B89` | USB |
| [Corsair STRAFE RGB](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/strafe-rgb.json) | `corsair-strafe-rgb` | `1B1C:1B20` | USB |
| [DREVO BladeMaster TE](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/drevo/blademaster-te.json) | `drevo-blademaster-te` | `1A2C:B51F` | USB |
| [Ducky DK2108](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ducky/dk2108.json) | `ducky-dk2108` | `0F39:1083` | USB |
| [Genius Imperator](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/genius/imperator.json) | `genius-imperator` | `0458:4018` | USB |
| [Glorious GMMK Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/glorious/gmmk-pro.json) | `glorious-gmmk-pro` | `320F:5044` | USB |
| [HP USB Keyboard](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hp/usb-keyboard.json) | `hp-usb-keyboard` | `03F0:354A` | USB |
| [HyperX Alloy Elite RGB](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hyperx/alloy-elite-rgb.json) | `hyperx-alloy-elite-rgb` | `0951:16BE` | USB |
| [Keychron Q6](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/keychron/q6.json) | `keychron-q6` | `3434:0160` | USB |
| [Lenovo ThinkPad Compact Bluetooth Keyboard with TrackPoint](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/lenovo/thinkpad-compact-bluetooth-keyboard.json) | `lenovo-thinkpad-compact-bluetooth-keyboard` | `17EF:6048` | Bluetooth |
| [Lenovo Ultraslim Wireless Combo (keyboard)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/lenovo/ultraslim-wireless-combo.json) | `lenovo-ultraslim-wireless-combo` | `17EF:60D0` | USB |
| [Logitech Bolt Receiver (keyboard)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/bolt-receiver-keyboard.json) | `logitech-bolt-receiver-keyboard` | `046D:C548` | USB |
| [Logitech G710](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g710.json) | `logitech-g710` | `046D:C24D` | USB |
| [Logitech G810](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g810.json) | `logitech-g810` | `046D:C337` | USB |
| [Logitech G815](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g815.json) | `logitech-g815` | `046D:C33F` | USB |
| [Logitech Unifying Receiver (keyboard)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/unifying-receiver-keyboard.json) | `logitech-unifying-receiver-keyboard` | `046D:C52B` | USB |
| [Logitech USB Receiver C52E (keyboard)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/usb-receiver-c52e-keyboard.json) | `logitech-usb-receiver-c52e-keyboard` | `046D:C52E` | USB |
| [Microsoft Designer Keyboard (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/designer-keyboard.json) | `microsoft-designer-keyboard` | `045E:0806` | Bluetooth |
| [Microsoft Natural Ergonomic Keyboard 4000](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/natural-ergonomic-4000.json) | `microsoft-natural-ergonomic-4000` | `045E:00DB` | USB |
| [Microsoft Wired Keyboard 600](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/wired-keyboard-600.json) | `microsoft-wired-keyboard-600` | `045E:0750` | USB |
| [Obins Anne Pro 2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/obins/anne-pro-2.json) | `obins-anne-pro-2` | `04D9:A293` | USB |
| [HHKB Classic](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pfu/hhkb-classic.json) | `hhkb-classic` | `04FE:0020` | USB |
| [HHKB Professional (Topre)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pfu/hhkb-professional.json) | `hhkb-professional` | `0853:0100` | USB |
| [HHKB Professional JP](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pfu/hhkb-professional-jp.json) | `hhkb-professional-jp` | `04FE:000D` | USB |
| [HHKB Studio (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pfu/hhkb-studio.json) | `hhkb-studio` | `04FE:0016` | Bluetooth |
| [Raspberry Pi 400 Keyboard](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/raspberry-pi/pi-400-keyboard.json) | `raspberry-pi-400-keyboard` | `04D9:0007` | USB |
| [Razer BlackWidow V3 Mini](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/blackwidow-v3-mini.json) | `razer-blackwidow-v3-mini` | `1532:0258` | USB |
| [Razer BlackWidow V4 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/blackwidow-v4-pro.json) | `razer-blackwidow-v4-pro` | `1532:028D` | USB |
| [Razer BlackWidow V4 X](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/blackwidow-v4-x.json) | `razer-blackwidow-v4-x` | `1532:0293` | USB |
| [Razer Cynosa Chroma Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/cynosa-chroma-pro.json) | `razer-cynosa-chroma-pro` | `1532:022C` | USB |
| [Razer DeathStalker V2 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/deathstalker-v2-pro.json) | `razer-deathstalker-v2-pro` | `1532:0290` | USB |
| [Razer Huntsman V3 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/huntsman-v3-pro.json) | `razer-huntsman-v3-pro` | `1532:02A6` | USB |
| [Razer Ornata V3](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/ornata-v3.json) | `razer-ornata-v3` | `1532:02A1` | USB |
| [Razer Pro Type Ultra](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/pro-type-ultra.json) | `razer-pro-type-ultra` | `1532:027B` | USB |
| [GamaKay LK67](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/royuan/gamakay-lk67.json) | `royuan-gamakay-lk67` | `0461:4002` | USB |
| [Topre Realforce 108 US](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/topre/realforce-108us.json) | `realforce-108us` | `0853:0148` | USB |
| [Topre Realforce RGB](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/topre/realforce-rgb.json) | `realforce-rgb` | `0853:013A` | USB |
| [Truly Ergonomic CLEAVE](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/truly-ergonomic/cleave.json) | `truly-ergonomic-cleave` | `258A:0016` | USB |
| [Varmilo MA109C](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/varmilo/ma109c.json) | `varmilo-ma109c` | `04D9:D001` | USB |

## Mice

| Device | Profile ID | VID:PID | Bus |
|---|---|---|---|
| [Apple Pro Mouse](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/apple/pro-mouse.json) | `apple-pro-mouse` | `05AC:0302` | USB |
| [ASUS ROG Gladius](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asus/rog-gladius.json) | `asus-rog-gladius` | `0B05:181A` | USB |
| [ASUS ROG Spatha](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asus/rog-spatha.json) | `asus-rog-spatha` | `0B05:181C` | USB |
| [Corsair Harpoon RGB Wireless](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/harpoon-rgb-wireless.json) | `corsair-harpoon-rgb-wireless` | `1B1C:1B5E` | USB |
| [Corsair M65 RGB Ultra](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/m65-rgb-ultra.json) | `corsair-m65-rgb-ultra` | `1B1C:1B9E` | USB |
| [Corsair Scimitar RGB Elite](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/corsair/scimitar-rgb-elite.json) | `corsair-scimitar-rgb-elite` | `1B1C:1B8B` | USB |
| [Dell MS116](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/dell/ms116.json) | `dell-ms116` | `413C:301A` | USB |
| [Genius Gila](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/genius/gila.json) | `genius-gila` | `0458:0138` | USB |
| [HyperX Pulsefire Dart (cable)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hyperx/pulsefire-dart.json) | `hyperx-pulsefire-dart` | `0951:16E2` | USB |
| [HyperX Pulsefire Dart (receiver)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hyperx/pulsefire-dart-receiver.json) | `hyperx-pulsefire-dart-receiver` | `0951:16E1` | USB |
| [Kensington Slimblade Trackball](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/kensington/slimblade.json) | `kensington-slimblade` | `047D:2041` | USB |
| [Logitech Bolt Receiver (mouse)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/bolt-receiver-mouse.json) | `logitech-bolt-receiver-mouse` | `046D:C548` | USB |
| [Logitech G403 HERO](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g403-hero.json) | `logitech-g403-hero` | `046D:C08F` | USB |
| [Logitech G5](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g5.json) | `logitech-g5` | `046D:C049` | USB |
| [Logitech G500s](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g500s.json) | `logitech-g500s` | `046D:C24E` | USB |
| [Logitech G502 HERO](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g502-hero.json) | `logitech-g502-hero` | `046D:C08B` | USB |
| [Logitech G502 X](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g502-x.json) | `logitech-g502-x` | `046D:C099` | USB |
| [Logitech G903 LIGHTSPEED](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g903-lightspeed.json) | `logitech-g903-lightspeed` | `046D:C091` | USB |
| [Logitech Gaming Mouse G502](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/gaming-mouse-g502.json) | `logitech-gaming-mouse-g502` | `046D:C332` | USB |
| [Logitech M557 (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/m557.json) | `logitech-m557` | `046D:B010` | Bluetooth |
| [Logitech MX Anywhere 3S (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/mx-anywhere-3s.json) | `logitech-mx-anywhere-3s` | `046D:B037` | Bluetooth |
| [Logitech MX Master 3S (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/mx-master-3s.json) | `logitech-mx-master-3s` | `046D:B034` | Bluetooth |
| [Logitech MX510](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/mx510.json) | `logitech-mx510` | `046D:C01D` | USB |
| [Logitech MX518](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/mx518.json) | `logitech-mx518` | `046D:C08E` | USB |
| [Logitech Unifying Receiver (mouse)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/unifying-receiver-mouse.json) | `logitech-unifying-receiver-mouse` | `046D:C52B` | USB |
| [Logitech USB Optical Mouse](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/usb-optical-mouse.json) | `logitech-usb-optical-mouse` | `046D:C077` | USB |
| [Logitech USB Trackball](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/usb-trackball.json) | `logitech-usb-trackball` | `046D:C408` | USB |
| [Microsoft 2.4GHz Transceiver v9.0 (mouse)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/transceiver-v9-mouse.json) | `microsoft-transceiver-v9-mouse` | `045E:07A5` | USB |
| [Microsoft Classic IntelliMouse](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/classic-intellimouse.json) | `microsoft-classic-intellimouse` | `045E:0823` | USB |
| [Microsoft Notebook Optical Mouse](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/notebook-optical-mouse.json) | `microsoft-notebook-optical-mouse` | `045E:007D` | USB |
| [Microsoft Optical Mouse with Tilt Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/optical-mouse-tilt-wheel.json) | `microsoft-optical-mouse-tilt-wheel` | `045E:00D1` | USB |
| [Microsoft Sculpt Touch Mouse (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/sculpt-touch-mouse.json) | `microsoft-sculpt-touch-mouse` | `045E:077C` | Bluetooth |
| [Pulsar Xlite Wireless](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pulsar/xlite-wireless.json) | `pulsar-xlite-wireless` | `25A7:FA7C` | USB |
| [Rapoo M50 Plus Silent](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/rapoo/m50-plus-silent.json) | `rapoo-m50-plus-silent` | `24AE:2015` | USB |
| [Razer Basilisk V2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/basilisk-v2.json) | `razer-basilisk-v2` | `1532:0085` | USB |
| [Razer Basilisk V3 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/basilisk-v3-pro.json) | `razer-basilisk-v3-pro` | `1532:00AA` | USB |
| [Razer Basilisk V3 X HyperSpeed](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/basilisk-v3-x-hyperspeed.json) | `razer-basilisk-v3-x-hyperspeed` | `1532:00B9` | USB |
| [Razer Cobra](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/cobra.json) | `razer-cobra` | `1532:00A3` | USB |
| [Razer DeathAdder V2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/deathadder-v2.json) | `razer-deathadder-v2` | `1532:0084` | USB |
| [Razer DeathAdder V3](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/deathadder-v3.json) | `razer-deathadder-v3` | `1532:00B2` | USB |
| [Razer DeathAdder V3 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/deathadder-v3-pro.json) | `razer-deathadder-v3-pro` | `1532:00B6` | USB |
| [Razer Naga Trinity](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/naga-trinity.json) | `razer-naga-trinity` | `1532:0067` | USB |
| [Razer Orochi V2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/orochi-v2.json) | `razer-orochi-v2` | `1532:00E0` | USB |
| [Razer Viper Mini](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/viper-mini.json) | `razer-viper-mini` | `1532:008A` | USB |
| [Razer Viper Ultimate](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/viper-ultimate.json) | `razer-viper-ultimate` | `1532:007A` | USB |
| [Razer Viper V3 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/viper-v3-pro.json) | `razer-viper-v3-pro` | `1532:00C1` | USB |
| [Redragon M690 PRO](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/redragon/m690-pro.json) | `redragon-m690-pro` | `258A:002E` | USB |
| [SteelSeries Kana](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/steelseries/kana.json) | `steelseries-kana` | `1038:1364` | USB |
| [SteelSeries Rival](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/steelseries/rival.json) | `steelseries-rival` | `1038:1384` | USB |
| [SteelSeries Rival 600](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/steelseries/rival-600.json) | `steelseries-rival-600` | `1038:1724` | USB |
| [Xiaomi Mi Wireless Mouse](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/xiaomi/mi-wireless-mouse.json) | `xiaomi-mi-wireless-mouse` | `2717:003B` | USB |
| [ZOWIE Gaming Mouse](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/zowie/gaming-mouse.json) | `zowie-gaming-mouse` | `1AF3:0001` | USB |

## Gamepads

| Device | Profile ID | VID:PID | Bus |
|---|---|---|---|
| [8BitDo Pro 2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/8bitdo/pro-2.json), **no descriptor** | `8bitdo-pro-2` | `2DC8:6003` | USB |
| [8BitDo SN30 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/8bitdo/sn30-pro.json), **no descriptor** | `8bitdo-sn30-pro` | `2DC8:6001` | USB |
| [8BitDo Ultimate Wired Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/8bitdo/ultimate-wired.json), **no descriptor** | `8bitdo-ultimate-wired` | `2DC8:2002` | USB |
| [P5 General (PS5-compatible Activtor)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/p5general-activtor.json) | `p5general-activtor` | `2B81:0101` | USB |
| [Adafruit CircuitPython Standard Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/circuitpython-gamepad.json) | `circuitpython-gamepad` | `239A:80F4` | USB |
| [Amazon Luna Controller (Bluetooth LE)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/amazon/luna-ble.json) | `amazon-luna-ble` | `0171:0419` | Bluetooth |
| [Amazon Luna Controller (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/amazon/luna-usb.json) | `amazon-luna-usb` | `1949:0419` | USB |
| [DaemonBite NES Controller Adapter](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/daemonbite-nes.json) | `daemonbite-nes` | `2341:8036` | USB |
| [DaemonBite Sega Genesis/Saturn Controller Adapter](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/daemonbite-genesis.json) | `daemonbite-genesis` | `2341:8036` | USB |
| [DaemonBite SNES Controller Adapter](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/daemonbite-snes.json) | `daemonbite-snes` | `2341:8036` | USB |
| [DragonRise DVTech JS19 Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/dragonrise-js19.json) | `dragonrise-dvtech-js19` | `0079:0011` | USB |
| [DragonRise Generic Gamepad (PC TWIN SHOCK)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/dragonrise-0006.json) | `dragonrise-0006` | `0079:0006` | USB |
| [DragonRise PC TWIN SHOCK Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/dragonrise-0006-twin-shock.json) | `dragonrise-twin-shock-0006` | `0079:0006` | USB |
| [Retrolink/DragonRise SNES USB Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/retrolink-snes-0011.json) | `retrolink-snes-0011` | `0079:0011` | USB |
| [Flydigi Vader 4 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/flydigi/vader-4-pro.json) | `vader-4-pro` | `04B4:2412` | USB |
| [Generic DirectInput USB Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/generic-dinput-gamepad.json) | `generic-dinput-gamepad` | `0079:0006` | USB |
| [MPG/FeralAI HID Gamepad (Hori FC Clone)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/mpg-hid-gamepad.json) | `mpg-hid-gamepad` | `0F0D:0094` | USB |
| [PS3-compatible Alt Gamepad (GP2040-CE)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/ps3-alt-gamepad.json) | `ps3-alt-gamepad` | `10C4:82C0` | USB |
| [TinyUSB Generic Gamepad (RP2040/ESP32)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/tinyusb-gamepad.json) | `tinyusb-generic-gamepad` | `CAFE:4005` | USB |
| [TinyUSB Standard Gamepad (No Report ID)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/tinyusb-gamepad-noid.json) | `tinyusb-gamepad-no-reportid` | `CAFE:4005` | USB |
| [NicoHood Arduino HID Gamepad (Generic)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/nicohood-arduino-gamepad.json) | `nicohood-arduino-gamepad` | `2341:8036` | USB |
| [Google Stadia Controller (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/google/stadia-bt.json) | `stadia-controller-bt` | `18D1:9400` | Bluetooth |
| [Google Stadia Controller (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/google/stadia-usb.json) | `stadia-controller-usb` | `18D1:9400` | USB |
| [SInput Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/handheld-legend/sinput.json) | `sinput` | `2E8A:10C6` | USB |
| [HORI Fighting Stick Alpha (PS5)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/fighting-stick-alpha.json), **no descriptor** | `hori-fighting-stick-alpha` | `0F0D:0184` | USB |
| [HORI PC Engine Mini Pad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/pcengine-mini.json) | `hori-pcengine-mini` | `0F0D:0138` | USB |
| [HORI POKKEN Controller (Switch)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/pokken-controller.json) | `hori-pokken-controller` | `0F0D:0092` | USB |
| [HORI Real Arcade Pro V Kai (Xbox)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/rap-v-kai.json), **no descriptor** | `hori-rap-v-kai` | `0F0D:0078` | USB |
| [HORIPAD for Nintendo Switch](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/horipad-switch.json) | `hori-horipad-switch` | `0F0D:00C1` | USB |
| [HORIPAD Steam Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/horipad-steam.json) | `hori-horipad-steam` | `0F0D:0196` | USB |
| [iBuffalo Classic USB SNES Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/ibuffalo-snes.json) | `ibuffalo-snes` | `0583:2060` | USB |
| [Joypad-OS Generic HID Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/joypad-generic-hid.json) | `joypad-generic-hid` | `2563:0576` | USB |
| [Joypad-OS Steam Input Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/joypad-steam-input.json) | `joypad-steam-input` | `2E8A:10C6` | USB |
| [Joypad-OS XAC-compatible Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/joypad-xac.json) | `joypad-xac` | `2563:0576` | USB |
| [Logitech Gamepad F310](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/f310.json) | `logitech-f310` | `046D:C216` | USB |
| [Logitech Wireless Gamepad F710](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/f710.json) | `logitech-f710` | `046D:C219` | Xbox Wireless Adapter |
| [Xbox 360 Arcade Stick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-arcade-stick.json) | `xbox-360-arcade-stick` | `045E:028E` | USB |
| [Xbox 360 Controller (Wired)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-wired.json) | `xbox-360-wired` | `045E:028E` | USB |
| [Xbox 360 Controller Type 2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-type2.json) | `xbox-360-type2` | `045E:028E` | USB |
| [Xbox 360 Wireless Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-wireless.json) | `xbox-360-wireless` | `045E:02A1` | Xbox Wireless Adapter |
| [Xbox Adaptive Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-adaptive.json) | `xbox-adaptive` | `045E:0B0A` | USB |
| [Xbox Elite Series 2 Controller (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-elite-v2-bt.json) | `xbox-elite-v2-bt` | `045E:0B05` | Bluetooth |
| [Xbox Elite Series 2 Controller (Bluetooth, PID 0x0B22)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-elite-v2-bt-v2.json) | `xbox-elite-v2-bt-v2` | `045E:0B22` | Bluetooth |
| [Xbox Elite Wireless Controller Series 1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-elite-v1.json) | `xbox-elite-v1` | `045E:02E3` | USB |
| [Xbox Elite Wireless Controller Series 2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-elite-v2.json) | `xbox-elite-v2` | `045E:0B00` | USB |
| [Xbox One Controller (Original, Model 1537)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-one-original.json) | `xbox-one-original` | `045E:02D1` | USB |
| [Xbox One Controller (Rev 1, Model 1697)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-one-rev1.json) | `xbox-one-rev1` | `045E:02DD` | USB |
| [Xbox One S Controller (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-one-s-bt.json) | `xbox-one-s-bt` | `045E:02FD` | Bluetooth |
| [Xbox One S Controller (Bluetooth): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-one-s-bt-djm00n.json) | `xbox-one-s-bt-full` | `045E:02FD` | Bluetooth |
| [Xbox One S Controller (Model 1708)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-one-s.json) | `xbox-one-s` | `045E:02EA` | USB |
| [Xbox One S Controller (Model 1708): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-one-s-full.json) | `xbox-one-s-full` | `045E:02EA` | USB |
| [Xbox Series X\|S Controller (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-series-xs-bt.json) | `xbox-series-xs-bt` | `045E:0B13` | Bluetooth |
| [Xbox Series X\|S Controller (Model 1914)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-series-xs.json) | `xbox-series-xs` | `045E:0B12` | USB |
| [BigBen Game Pad for PS3](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nacon/bigben-ps4.json) | `nacon-bigben-ps4` | `146B:0902` | USB |
| [GameCube Controller Adapter (HID)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/gamecube-adapter-hid.json) | `gamecube-adapter-hid` | `057E:0337` | USB |
| [GameCube Controller Adapter (Wii U / Switch): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/gamecube-adapter.json) | `gamecube-adapter` | `057E:0337` | USB |
| [Joypad-OS GameCube Adapter (HID)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/joypad-gc-adapter.json) | `joypad-gc-adapter` | `057E:0337` | USB |
| [N64 Controller (Nintendo Switch Online)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/n64-nso.json) | `n64-nso` | `057E:2019` | Bluetooth |
| [N64 Controller (Nintendo Switch Online) (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/n64-nso-usb.json) | `n64-nso-usb` | `057E:2019` | USB |
| [Nintendo Switch 2 Joy-Con (L)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch2-joycon-l.json), **no descriptor** | `switch2-joycon-l` | `057E:2067` | USB |
| [Nintendo Switch 2 Joy-Con (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch2-joycon-r.json), **no descriptor** | `switch2-joycon-r` | `057E:2066` | USB |
| [Nintendo Switch 2 Pro Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch2-pro.json) | `switch2-pro-controller` | `057E:2069` | USB |
| [Nintendo Switch 2 Pro Controller: Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch2-pro-composite.json) | `switch2-pro-controller-composite` | `057E:2069` | USB |
| [Nintendo Switch Joy-Con (L)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/joycon-l.json) | `joycon-l` | `057E:2006` | Bluetooth |
| [Nintendo Switch Joy-Con (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/joycon-r.json) | `joycon-r` | `057E:2007` | Bluetooth |
| [Nintendo Switch Joy-Con Charging Grip](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/joycon-charging-grip.json) | `joycon-charging-grip` | `057E:200E` | USB |
| [Nintendo Switch Joy-Con Charging Grip with Joy-Con (L)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/joycon-l-usb.json) | `joycon-l-usb` | `057E:200E` | USB |
| [Nintendo Switch Joy-Con Charging Grip with Joy-Con (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/joycon-r-usb.json) | `joycon-r-usb` | `057E:200E` | USB |
| [Nintendo Switch Pro Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch-pro.json) | `switch-pro` | `057E:2009` | Bluetooth |
| [Nintendo Switch Pro Controller (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch-pro-usb.json) | `switch-pro-usb` | `057E:2009` | USB |
| [Sega Genesis Controller (Nintendo Switch Online)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/genesis-nso.json) | `genesis-nso` | `057E:2017` | Bluetooth |
| [Sega Genesis Controller (Nintendo Switch Online) (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/genesis-nso-usb.json) | `genesis-nso-usb` | `057E:201E` | USB |
| [SNES Controller (Nintendo Switch Online)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/snes-nso.json) | `snes-nso` | `057E:2017` | Bluetooth |
| [SNES Controller (Nintendo Switch Online) (USB)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/snes-nso-usb.json) | `snes-nso-usb` | `057E:2017` | USB |
| [Razer Panthera (PS4 Mode)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/panthera-ps4.json) | `razer-panthera-ps4` | `1532:0401` | USB |
| [Razer Wolverine V3 Pro (Wired)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/razer/wolverine-v3-pro.json) | `razer-wolverine-v3-pro` | `1532:0A3F` | USB |
| [Sega Astro City Mini Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sega/astro-city-mini.json) | `sega-astro-city-mini` | `0CA3:0027` | USB |
| [Sega Mega Drive Mini Gamepad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sega/mega-drive-mini.json) | `sega-mega-drive-mini` | `0CA3:0024` | USB |
| [ShanWan/Gioteck PS3 Wireless Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/shanwan-gioteck.json) | `shanwan-gioteck-ps3` | `25F0:C131` | Xbox Wireless Adapter |
| [SNK Neo Geo Mini Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/snk/neogeo-mini.json) | `snk-neogeo-mini` | `20BC:5500` | USB |
| [DualSense (PS5)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense.json) | `dualsense` | `054C:0CE6` | USB |
| [DualSense (PS5): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-composite.json) | `dualsense-composite` | `054C:0CE6` | USB |
| [DualSense (PS5, Bluetooth, Launch Firmware)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-bt.json) | `dualsense-bt` | `054C:0CE6` | Bluetooth |
| [DualSense Edge (PS5)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-edge.json) | `dualsense-edge` | `054C:0DF2` | USB |
| [DualSense Edge (PS5): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-edge-composite.json) | `dualsense-edge-composite` | `054C:0DF2` | USB |
| [DualSense Edge (PS5, Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-edge-bt.json) | `dualsense-edge-bt` | `054C:0DF2` | Bluetooth |
| [DualShock 3 (SIXAXIS)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-3.json) | `dualshock-3` | `054C:0268` | USB |
| [DualShock 3 (SIXAXIS): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-3-full.json) | `dualshock-3-full` | `054C:0268` | USB |
| [DualShock 4 v1 (Console Pairing)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-4-v1-full.json) | `dualshock-4-v1-full` | `054C:05C4` | USB |
| [DualShock 4 v1 (CUH-ZCT1)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-4-v1.json) | `dualshock-4-v1` | `054C:05C4` | USB |
| [DualShock 4 v2 (Bluetooth)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-4-v2-bt.json) | `dualshock-4-v2-bt` | `054C:09CC` | Bluetooth |
| [DualShock 4 v2 (CUH-ZCT2)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-4-v2.json) | `dualshock-4-v2` | `054C:09CC` | USB |
| [DualShock 4 v2 (CUH-ZCT2): Full](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-4-v2-composite.json) | `dualshock-4-v2-composite` | `054C:09CC` | USB |
| [PlayStation Classic Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/ps-classic.json) | `ps-classic` | `054C:0CDA` | USB |
| [DualSense (PS5, Bluetooth, Current Firmware)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-bt-full.json) | `dualsense-bt-full` | `054C:0CE6` | Bluetooth |
| [Taito Egret II Mini Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/taito/egret-ii-mini.json) | `taito-egret-ii-mini` | `0AE4:0702` | USB |
| [Steam Controller (2026)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/valve/steam-controller-2.json) | `steam-controller-2` | `28DE:1302` | USB |
| [Steam Controller (Composite)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/valve/steam-controller-composite.json) | `steam-controller-composite` | `28DE:1102` | USB |
| [Steam Controller (Wired)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/valve/steam-controller.json) | `steam-controller` | `28DE:1102` | USB |
| [Steam Deck Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/valve/steam-deck.json) | `steam-deck` | `28DE:1205` | USB |
| [Steam Deck Controller (Composite)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/valve/steam-deck-composite.json) | `steam-deck-composite` | `28DE:1205` | USB |

## Wheels and pedals

| Device | Profile ID | VID:PID | Bus |
|---|---|---|---|
| [Asetek SimSports Forte Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asetek/asetek-forte-pedals.json), **no descriptor** | `asetek-forte-pedals` | `2433:F101` | USB |
| [Asetek SimSports Forte Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asetek/asetek-forte.json), **no descriptor** | `asetek-forte` | `2433:F301` | USB |
| [Asetek SimSports Invicta Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asetek/asetek-invicta-pedals.json), **no descriptor** | `asetek-invicta-pedals` | `2433:F100` | USB |
| [Asetek SimSports Invicta Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asetek/asetek-invicta.json), **no descriptor** | `asetek-invicta` | `2433:F300` | USB |
| [Asetek SimSports La Prima Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asetek/asetek-la-prima.json), **no descriptor** | `asetek-la-prima` | `2433:F303` | USB |
| [Asetek SimSports Tony Kanaan Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/asetek/asetek-tony-kanaan.json), **no descriptor** | `asetek-tony-kanaan` | `2433:F306` | USB |
| [Cammus C12 Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/cammus/cammus-c12.json), **no descriptor** | `cammus-c12` | `3416:0302` | USB |
| [Cammus C5 Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/cammus/cammus-c5.json), **no descriptor** | `cammus-c5` | `3416:0301` | USB |
| [CH Products Pro Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/pro-pedals.json), **no descriptor** | `ch-pro-pedals` | `068E:0501` | USB |
| [Fanatec ClubSport Pedals V3](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/clubsport-pedals-v3.json), **no descriptor** | `fanatec-clubsport-pedals-v3` | `0EB7:183B` | USB |
| [Fanatec ClubSport V2 Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/clubsport-v2.json), **no descriptor** | `fanatec-clubsport-v2` | `0EB7:0001` | USB |
| [Fanatec ClubSport V2.5 Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/clubsport-v25.json), **no descriptor** | `fanatec-clubsport-v25` | `0EB7:0004` | USB |
| [Fanatec CSL DD Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csl-dd.json), **no descriptor** | `fanatec-csl-dd` | `0EB7:0020` | USB |
| [Fanatec CSL Elite Pedals LC V1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csl-elite-pedals-lc.json), **no descriptor** | `fanatec-csl-elite-pedals-lc` | `0EB7:6204` | USB |
| [Fanatec CSL Elite PS4 Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csl-elite-ps4.json), **no descriptor** | `fanatec-csl-elite-ps4` | `0EB7:0005` | USB |
| [Fanatec CSL Elite V2 Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csl-elite-pedals-v2.json), **no descriptor** | `fanatec-csl-elite-pedals-v2` | `0EB7:6206` | USB |
| [Fanatec CSL Elite Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csl-elite.json), **no descriptor** | `fanatec-csl-elite` | `0EB7:0E03` | USB |
| [Fanatec CSL Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csl-pedals.json), **no descriptor** | `fanatec-csl-pedals` | `0EB7:6205` | USB |
| [Fanatec CSR Elite Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/csr-elite.json), **no descriptor** | `fanatec-csr-elite` | `0EB7:0011` | USB |
| [Fanatec Podium DD1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/podium-dd1.json), **no descriptor** | `fanatec-podium-dd1` | `0EB7:0006` | USB |
| [Fanatec Podium DD2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/podium-dd2.json), **no descriptor** | `fanatec-podium-dd2` | `0EB7:0007` | USB |
| [FFBeast Force Feedback Rudder](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/ffbeast-rudder.json), **no descriptor** | `ffbeast-rudder` | `045B:5968` | USB |
| [FFBeast Force Feedback Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/ffbeast-wheel.json), **no descriptor** | `ffbeast-wheel` | `045B:59D7` | USB |
| [Simucube 1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/simucube/simucube-1.json), **no descriptor** | `simucube-1` | `16D0:0D5A` | USB |
| [Simucube 2 Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/simucube/simucube-2-pro.json), **no descriptor** | `simucube-2-pro` | `16D0:0D60` | USB |
| [Simucube 2 Sport](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/simucube/simucube-2-sport.json), **no descriptor** | `simucube-2-sport` | `16D0:0D61` | USB |
| [Simucube 2 Ultimate](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/simucube/simucube-2-ultimate.json), **no descriptor** | `simucube-2-ultimate` | `16D0:0D5F` | USB |
| [Heusinkveld Sprint Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/heusinkveld/sprint-pedals.json), **no descriptor** | `heusinkveld-sprint-pedals` | `30B7:1001` | USB |
| [Heusinkveld Ultimate Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/heusinkveld/ultimate-pedals.json) | `heusinkveld-ultimate-pedals` | `30B7:1003` | USB |
| [HORI Racing Wheel Apex](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/hori/racing-wheel-apex.json), **no descriptor** | `hori-racing-wheel-apex` | `0F0D:00A4` | USB |
| [Leo Bodnar SLI-M Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/leo-bodnar-pedals.json), **no descriptor** | `leo-bodnar-pedals` | `1DD2:100C` | USB |
| [Logitech Driving Force](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/driving-force.json) | `logitech-driving-force` | `046D:C294` | USB |
| [Logitech Driving Force GT](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/driving-force-gt.json) | `logitech-driving-force-gt` | `046D:C29A` | USB |
| [Logitech Driving Force Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/driving-force-pro.json) | `logitech-driving-force-pro` | `046D:C298` | USB |
| [Logitech Formula Vibration Feedback Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/formula-vibration.json) | `logitech-formula-vibration` | `046D:CA04` | USB |
| [Logitech G PRO Racing Wheel (PlayStation)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g-pro-ps.json) | `logitech-g-pro-ps` | `046D:C268` | USB |
| [Logitech G PRO Racing Wheel (Xbox)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g-pro-xbox.json) | `logitech-g-pro-xbox` | `046D:C272` | USB |
| [Logitech G25 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g25.json) | `logitech-g25` | `046D:C299` | USB |
| [Logitech G27 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g27.json) | `logitech-g27` | `046D:C29B` | USB |
| [Logitech G29 Driving Force Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g29.json) | `logitech-g29` | `046D:C24F` | USB |
| [Logitech G29 Driving Force Racing Wheel (PS4 mode)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g29-ps4.json) | `logitech-g29-ps4` | `046D:C260` | USB |
| [Logitech G920 Driving Force Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g920.json) | `logitech-g920` | `046D:C262` | USB |
| [Logitech G923 Racing Wheel (PlayStation)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g923-ps.json) | `logitech-g923-ps` | `046D:C266` | USB |
| [Logitech G923 Racing Wheel (Xbox)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/g923-xbox.json) | `logitech-g923-xbox` | `046D:C26E` | USB |
| [Logitech GT Force (WingMan FFG)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/gt-force.json) | `logitech-gt-force` | `046D:C293` | USB |
| [Logitech MOMO Racing (Black)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/momo-racing.json) | `logitech-momo-racing` | `046D:CA03` | USB |
| [Logitech MOMO Racing Force (Red)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/momo-force.json) | `logitech-momo-force` | `046D:C295` | USB |
| [Logitech RS Pedals (Standalone)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/rs-pedals.json), **no descriptor** | `logitech-rs-pedals` | `046D:C277` | USB |
| [Logitech Speed Force Wireless (Wii)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/speed-force-wireless.json) | `logitech-speed-force-wireless` | `046D:C29C` | Xbox Wireless Adapter |
| [Logitech WingMan Formula GP](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/wingman-formula-gp.json) | `logitech-wingman-formula-gp` | `046D:C20E` | USB |
| [Xbox 360 Racing Wheel v1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-wheel-v1.json) | `xbox-360-wheel-v1` | `045E:028E` | USB |
| [Xbox 360 Racing Wheel v2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-wheel-v2.json) | `xbox-360-wheel-v2` | `045E:028E` | USB |
| [MMOS Force Feedback Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/mmos-ffb.json), **no descriptor** | `mmos-ffb` | `F055:0FFB` | USB |
| [MOZA R12 Racing Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/moza/moza-r12.json), **no descriptor** | `moza-r12` | `346E:0006` | USB |
| [MOZA R16/R21 Racing Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/moza/moza-r16.json), **no descriptor** | `moza-r16` | `346E:0000` | USB |
| [MOZA R3 Racing Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/moza/moza-r3.json), **no descriptor** | `moza-r3` | `346E:0005` | USB |
| [MOZA R5 Racing Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/moza/moza-r5.json), **no descriptor** | `moza-r5` | `346E:0004` | USB |
| [MOZA R9 Racing Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/moza/moza-r9.json), **no descriptor** | `moza-r9` | `346E:0002` | USB |
| [OpenFFBoard (Open-Source FFB Wheel)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/openffboard.json), **no descriptor** | `openffboard` | `1209:FFB0` | USB |
| [PXN V10 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pxn/pxn-v10.json), **no descriptor** | `pxn-v10` | `11FF:3245` | USB |
| [PXN V12 Lite Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pxn/pxn-v12-lite.json), **no descriptor** | `pxn-v12-lite` | `11FF:1112` | USB |
| [PXN V12 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pxn/pxn-v12.json), **no descriptor** | `pxn-v12` | `11FF:1212` | USB |
| [PXN VD6 WAS Bundle Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pxn/pxn-vd6.json) | `pxn-vd6` | `36E6:400F` | USB |
| [Lite Star GT987 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/pxn/litestar-gt987.json), **no descriptor** | `litestar-gt987` | `11FF:2141` | USB |
| [Simagic Alpha Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/simagic/simagic-alpha.json), **no descriptor** | `simagic-alpha` | `0483:0522` | USB |
| [Simagic GT Neo / EVO](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/simagic/simagic-gt-neo.json), **no descriptor** | `simagic-gt-neo` | `3670:0500` | USB |
| [SteelSeries SRW-S1 Steering Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/steelseries/srws1.json) | `steelseries-srws1` | `1038:1410` | USB |
| [Thrustmaster T-GT Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-gt.json), **no descriptor** | `thrustmaster-t-gt` | `044F:B684` | USB |
| [Thrustmaster T-LCM Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-lcm-pedals.json), **no descriptor** | `thrustmaster-t-lcm-pedals` | `044F:B371` | USB |
| [Thrustmaster T-Rudder Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-rudder-pedals.json) | `thrustmaster-t-rudder-pedals` | `044F:B679` | USB |
| [Thrustmaster T.Flight Rudder Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-flight-rudder-pedals.json), **no descriptor** | `thrustmaster-t-flight-rudder-pedals` | `044F:B678` | USB |
| [Thrustmaster T150 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t150.json) | `thrustmaster-t150` | `044F:B677` | USB |
| [Thrustmaster T248 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t248.json) | `thrustmaster-t248` | `044F:B696` | USB |
| [Thrustmaster T300RS (PS3 Advanced/F1 Mode)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t300rs-ps3-adv.json) | `thrustmaster-t300rs-ps3-adv` | `044F:B66F` | USB |
| [Thrustmaster T300RS (PS3 Normal Mode)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t300rs-ps3.json) | `thrustmaster-t300rs-ps3` | `044F:B66E` | USB |
| [Thrustmaster T300RS Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t300rs.json) | `thrustmaster-t300rs` | `044F:B66D` | USB |
| [Thrustmaster T500 RS Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t500rs.json) | `thrustmaster-t500rs` | `044F:B65E` | USB |
| [Thrustmaster T80 Racing Wheel](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t80.json) | `thrustmaster-t80` | `044F:B668` | USB |
| [Thrustmaster TPR Rudder Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/tpr-pedals.json), **no descriptor** | `thrustmaster-tpr-pedals` | `044F:B68F` | USB |
| [Thrustmaster TS-PC Racer](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/ts-pc-racer.json) | `thrustmaster-ts-pc-racer` | `044F:B689` | USB |
| [Thrustmaster TS-XW Racer](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/ts-xw.json) | `thrustmaster-ts-xw` | `044F:B692` | USB |
| [Thrustmaster TX Racing Wheel (Xbox)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/tx-xbox.json) | `thrustmaster-tx-xbox` | `044F:B669` | USB |
| [Turtle Beach VelocityOne Race (Steering Wheel)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/turtle-beach/race.json), **no descriptor** | `velocityone-race` | `10F5:7077` | USB |
| [VRS DirectForce Pro Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/vrs-dfp-pedals.json) | `vrs-dfp-pedals` | `0483:A3BE` | USB |
| [VRS DirectForce Pro Wheelbase](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/vrs-dfp-wheel.json), **no descriptor** | `vrs-dfp-wheel` | `0483:A355` | USB |
| [Winwing Skywalker Metal Rudder Pedals](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/winwing/skywalker-pedals.json), **no descriptor** | `winwing-skywalker-pedals` | `4098:BEF0` | USB |

## Flight

| Device | Profile ID | VID:PID | Bus |
|---|---|---|---|
| [CH Products Combatstick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/combatstick.json), **no descriptor** | `ch-combatstick` | `068E:00F4` | USB |
| [CH Products F-16 Combat Stick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/f16-combat-stick.json), **no descriptor** | `ch-f16-combat-stick` | `068E:0504` | USB |
| [CH Products Fighterstick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/fighterstick.json), **no descriptor** | `ch-fighterstick` | `068E:00F3` | USB |
| [FFBeast Force Feedback Joystick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/ffbeast-joystick.json), **no descriptor** | `ffbeast-joystick` | `045B:58F9` | USB |
| [Logitech Extreme 3D Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/extreme-3d-pro.json), **no descriptor** | `logitech-extreme-3d-pro` | `046D:C215` | USB |
| [Saitek X52 Flight Control System](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/x52.json) | `saitek-x52` | `06A3:075C` | USB |
| [Saitek X52 Pro Flight Control System](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/logitech/x52-pro.json), **no descriptor** | `saitek-x52-pro` | `06A3:0762` | USB |
| [SideWinder Force Feedback 2 Joystick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/sidewinder-force-feedback-2.json) | `sidewinder-force-feedback-2` | `045E:001B` | USB |
| [Xbox 360 Flight Stick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-flight-stick.json) | `xbox-360-flight-stick` | `045E:028E` | USB |
| [PhoenixRC 8-Axis Flight Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/phoenixrc.json) | `phoenixrc-pxrc` | `1781:0898` | USB |
| [Thrustmaster T-Flight HOTAS X](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-flight-hotas-x.json), **no descriptor** | `thrustmaster-t-flight-hotas-x` | `044F:B108` | USB |
| [Thrustmaster T.16000M Joystick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t16000m.json) | `thrustmaster-t16000m` | `044F:B10A` | USB |
| [Thrustmaster T.Flight HOTAS 4](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-flight-hotas-4.json) | `thrustmaster-t-flight-hotas-4` | `044F:B67B` | USB |
| [Thrustmaster T.Flight HOTAS One](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/t-flight-hotas-one.json) | `thrustmaster-t-flight-hotas-one` | `044F:B68D` | USB |
| [Turtle Beach VelocityOne Flightstick](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/turtle-beach/flightstick.json), **no descriptor** | `velocityone-flightstick` | `10F5:7084` | USB |
| [Virpil VPC Constellation Alpha (CM2 base)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/constellation-alpha-cm2.json), **no descriptor** | `virpil-constellation-alpha-cm2` | `3344:412F` | USB |
| [Virpil VPC Constellation Alpha (CM3 base)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/constellation-alpha-cm3.json), **no descriptor** | `virpil-constellation-alpha-cm3` | `3344:0391` | USB |
| [Virpil VPC Constellation Alpha (WarBRD-D base)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/constellation-alpha-warbrd.json), **no descriptor** | `virpil-constellation-alpha-warbrd` | `3344:43F5` | USB |
| [VKBsim Gladiator K (L)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gladiator-k-l.json), **no descriptor** | `vkbsim-gladiator-k-l` | `231D:0133` | USB |
| [VKBsim Gladiator K (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gladiator-k-r.json), **no descriptor** | `vkbsim-gladiator-k-r` | `231D:0132` | USB |
| [VKBsim Gladiator Modern Combat Pro](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gladiator-mcp.json), **no descriptor** | `vkbsim-gladiator-mcp` | `231D:0131` | USB |
| [VKBsim Gladiator NXT/EVO (L)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gladiator-evo-l.json), **no descriptor** | `vkbsim-gladiator-evo-l` | `231D:0201` | USB |
| [VKBsim Gladiator NXT/EVO (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gladiator-evo-r.json), **no descriptor** | `vkbsim-gladiator-evo-r` | `231D:0200` | USB |
| [VKBsim Gunfighter (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gunfighter.json), **no descriptor** | `vkbsim-gunfighter` | `231D:0125` | USB |
| [VKBsim Gunfighter Mk.III SCE (L)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gunfighter-sce-l.json), **no descriptor** | `vkbsim-gunfighter-sce-l` | `231D:0127` | USB |
| [VKBsim Gunfighter Mk.III SCE (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/gunfighter-sce-r.json), **no descriptor** | `vkbsim-gunfighter-sce-r` | `231D:0126` | USB |
| [Winwing Orion 2 Joystick Base](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/winwing/orion2-joystick.json), **no descriptor** | `winwing-orion2-joystick` | `4098:BEA1` | USB |
| [Winwing Ursa Minor Fighter Stick (R)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/winwing/ursa-minor.json), **no descriptor** | `winwing-ursa-minor` | `4098:BC2A` | USB |

## More

| Device | Profile ID | VID:PID | Bus |
|---|---|---|---|
| [CH Products Flight Sim Yoke](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/flight-sim-yoke.json), **no descriptor** | `ch-flight-sim-yoke` | `068E:00FF` | USB |
| [CH Products Pro Throttle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/pro-throttle.json), **no descriptor** | `ch-pro-throttle` | `068E:00F1` | USB |
| [CH Products Throttle Quadrant](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/ch-products/throttle-quadrant.json), **no descriptor** | `ch-throttle-quadrant` | `068E:00FA` | USB |
| [Fanatec ClubSport Handbrake V1.5](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/clubsport-handbrake.json) | `fanatec-clubsport-handbrake` | `0EB7:1A93` | USB |
| [Fanatec ClubSport Shifter SQ V1.5](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/fanatec/clubsport-shifter.json), **no descriptor** | `fanatec-clubsport-shifter` | `0EB7:1A92` | USB |
| [Heusinkveld Handbrake V2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/heusinkveld/handbrake-v2.json), **no descriptor** | `heusinkveld-handbrake-v2` | `30B7:1002` | USB |
| [Heusinkveld Sequential Shifter](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/heusinkveld/sequential-shifter.json), **no descriptor** | `heusinkveld-sequential-shifter` | `A020:3142` | USB |
| [Honeycomb Alpha Flight Controls (Yoke)](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/honeycomb/alpha.json), **no descriptor** | `honeycomb-alpha` | `294B:1900` | USB |
| [Honeycomb Bravo Throttle Quadrant](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/honeycomb/bravo.json), **no descriptor** | `honeycomb-bravo` | `294B:1901` | USB |
| [Xbox 360 Dance Pad](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-dance-pad.json) | `xbox-360-dance-pad` | `045E:028E` | USB |
| [Xbox 360 Guitar Controller v1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-guitar-v1.json) | `xbox-360-guitar-v1` | `045E:028E` | USB |
| [Xbox 360 Guitar Controller v2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/microsoft/xbox-360-guitar-v2.json) | `xbox-360-guitar-v2` | `045E:028E` | USB |
| [Oddor USB Handbrake](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/oddor-handbrake.json), **no descriptor** | `oddor-handbrake` | `1021:1888` | USB |
| [PlayStation 3 Blu-ray Remote](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/ps3-remote.json) | `ps3-remote` | `054C:0306` | Bluetooth |
| [PlayStation Move Motion Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/ps-move.json) | `ps-move` | `054C:03D5` | USB |
| [Thrustmaster TH8A Gear Shifter](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/thrustmaster/th8a-shifter.json) | `thrustmaster-th8a-shifter` | `044F:B660` | USB |
| [Turtle Beach VelocityOne Throttle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/turtle-beach/throttle.json), **no descriptor** | `velocityone-throttle` | `10F5:7085` | USB |
| [Virpil VPC Control Panel #1](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/control-panel-1.json), **no descriptor** | `virpil-control-panel-1` | `3344:0259` | USB |
| [Virpil VPC Control Panel #2](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/control-panel-2.json), **no descriptor** | `virpil-control-panel-2` | `3344:025B` | USB |
| [Virpil VPC MongoosT-50CM2 Throttle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/mongoost-50cm2-throttle.json), **no descriptor** | `virpil-mongoost-50cm2-throttle` | `3344:8193` | USB |
| [Virpil VPC MongoosT-50CM3 Throttle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/virpil/mongoost-50cm3-throttle.json), **no descriptor** | `virpil-mongoost-50cm3-throttle` | `3344:0194` | USB |
| [VKBsim NXT SEM THQ Module](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/sem-thq.json), **no descriptor** | `vkbsim-sem-thq` | `231D:2214` | USB |
| [VKBsim STECS Throttle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/vkbsim/stecs.json), **no descriptor** | `vkbsim-stecs` | `231D:012C` | USB |
| [VRC-2 Car/Flight Controller](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/misc/vrc2.json) | `vrc2` | `07C0:1125` | USB |
| [Winwing Orion Throttle Base II + F16EX Handle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/winwing/orion2-f16ex.json), **no descriptor** | `winwing-orion2-f16ex` | `4098:BE68` | USB |
| [Winwing Orion Throttle Base II + F18 Handle](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/winwing/orion2-f18.json), **no descriptor** | `winwing-orion2-f18` | `4098:BE62` | USB |

---

*Last updated for HIDMaestro 2.4.5.*
