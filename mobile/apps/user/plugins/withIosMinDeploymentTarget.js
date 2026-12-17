// Xcode 26+ rejects pod targets whose IPHONEOS_DEPLOYMENT_TARGET is below
// 15.0 (e.g. RNSVG 12.4, AsyncStorage resources 13.4), failing the build
// before compilation. Bump every pod target to the React Native 0.81
// minimum (15.5) in the Podfile post_install hook.
const { withDangerousMod, withXcodeProject } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# mesob: min deployment target';
const SNIPPET = `
    ${MARKER}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        if config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f < 15.5
          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.5'
        end
      end
    end
`;

function patchPodfile(contents) {
  if (contents.includes(MARKER)) return contents;
  if (/post_install do \|installer\|/.test(contents)) {
    return contents.replace(
      /post_install do \|installer\|/,
      (m) => `${m}\n${SNIPPET}`
    );
  }
  return `${contents}\npost_install do |installer|\n${SNIPPET}\nend\n`;
}

function withIosMinDeploymentTarget(config) {
  // App target itself must also be >= 15.5: Expo's Swift module is built
  // with a 15.5 minimum, so an app target at the prebuild default 15.1
  // fails with "compiling for iOS 15.1, but module 'Expo' has a minimum
  // deployment target of iOS 15.5".
  config = withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const configs = project.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configs)) {
      const settings = configs[key] && configs[key].buildSettings;
      if (settings && settings.IPHONEOS_DEPLOYMENT_TARGET !== undefined) {
        settings.IPHONEOS_DEPLOYMENT_TARGET = '15.5';
      }
    }
    return cfg;
  });
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const podfile = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      const contents = fs.readFileSync(podfile, 'utf8');
      fs.writeFileSync(podfile, patchPodfile(contents));
      return cfg;
    },
  ]);
}

module.exports = withIosMinDeploymentTarget;
module.exports.patchPodfile = patchPodfile;
