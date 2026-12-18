# GameKit is opt-in per build. Without EXPO_PUBLIC_ENABLE_GAME_CENTER=true the
# module compiles to a stub that reports isSupported() == false and the app
# binary does not link GameKit at all.
game_center_enabled = ENV['EXPO_PUBLIC_ENABLE_GAME_CENTER'] == 'true'

Pod::Spec.new do |s|
  s.name           = 'LearnrithmGameCenter'
  s.version        = '1.0.0'
  s.summary        = 'Learnrithm Game Center bridge'
  s.description    = 'Reports achievements and leaderboard scores to Game Center and presents its dashboard.'
  s.author         = 'Learnrithm'
  s.homepage       = 'https://learnrithm.com'
  s.license        = { :type => 'Proprietary' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS' =>
      game_center_enabled ? '$(inherited) LEARNRITHM_GAME_CENTER' : '$(inherited)',
  }
  s.frameworks = 'GameKit' if game_center_enabled

  s.source_files = '**/*.{h,m,swift}'
end
