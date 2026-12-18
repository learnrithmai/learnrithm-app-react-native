Pod::Spec.new do |s|
  s.name           = 'LearnrithmLiveActivity'
  s.version        = '1.0.0'
  s.summary        = 'Learnrithm progress Live Activity bridge'
  s.description    = 'Starts, updates and ends the Learnrithm progress Live Activity and reports its push token.'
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
  }

  s.source_files = '**/*.{h,m,swift}'
end
