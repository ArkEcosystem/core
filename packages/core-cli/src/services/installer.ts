import { sync } from "execa";
import * as semver from "semver";

import { injectable } from "../ioc";

/**
 * @export
 * @class Installer
 */
@injectable()
export class Installer {
    /**
     * @param {string} pkg
     * @memberof Installer
     */
    public install(pkg: string, tag: string = "latest-node24"): void {
        this.installPeerDependencies(pkg, tag);

        try {
            sync(`rm -f "\`yarn global dir\`"/node_modules/better-sqlite3/build/Release/better_sqlite3.node`, {
                shell: true,
            });
        } catch {}

        const { stdout, stderr, exitCode } = sync(`yarn global add ${pkg}@${tag} --force`, { shell: true });

        if (exitCode !== 0) {
            throw new Error(`"yarn global add ${pkg}@${tag} --force" exited with code ${exitCode}\n${stderr}`);
        }

        console.log(stdout);
    }

    public installPeerDependencies(pkg: string, tag: string = "latest-node24"): void {
        const { stdout, stderr, exitCode } = sync(`yarn info ${pkg}@${tag} peerDependencies --json`, { shell: true });

        if (exitCode !== 0) {
            throw new Error(
                `"yarn info ${pkg}@${tag} peerDependencies --json" exited with code ${exitCode}\n${stderr}`,
            );
        }

        for (const [peerPkg, peerPkgSemver] of Object.entries(JSON.parse(stdout).data ?? {})) {
            this.installRangeLatest(peerPkg, peerPkgSemver as string);
        }
    }

    public installRangeLatest(pkg: string, range: string): void {
        const { stdout, stderr, exitCode } = sync(`yarn info ${pkg} versions --json`, { shell: true });

        if (exitCode !== 0) {
            throw new Error(`"yarn info ${pkg} versions --json" exited with code ${exitCode}\n${stderr}`);
        }

        const versions = (JSON.parse(stdout).data as string[])
            .filter((v) => semver.satisfies(v, range))
            .sort((a, b) => semver.rcompare(a, b));

        if (versions.length === 0) {
            throw new Error(`No ${pkg} version to satisfy ${range}`);
        }

        this.install(pkg, versions[0]);
    }
}
