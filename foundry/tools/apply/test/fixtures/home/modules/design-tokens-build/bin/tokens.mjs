const args = process.argv.slice(2);
process.stdout.write(`tokens ${JSON.stringify(args)} in ${process.cwd()}\n`);
process.stderr.write("[tokens] fixture\n");
process.exitCode = args.includes("--target") && args.includes("dart") ? 1 : 0;
