@echo off
rem Slay the CLI launcher - runs the game through tsx on Node.
rem Usage: slay           start the game
rem        slay --help    flags and environment
rem        slay --seed SPIRE --character WATCHER --ascension 20
setlocal
node "%~dp0node_modules\tsx\dist\cli.mjs" "%~dp0src\cli\main.ts" %*
