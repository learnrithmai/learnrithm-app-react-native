Pod::Spec.new do |s|
  s.name           = 'LearnrithmStudyLock'
  s.version        = '1.0.0'
  s.summary        = 'Learnrithm Study lock (Screen Time API bridge)'
  s.description    = 'Family Controls authorization, the app picker, and a timed ManagedSettings shield that a DeviceActivity schedule lifts.'
  s.author         = 'Learnrithm'
  s.homepage       = 'https://learnrithm.com'
  s.license        = { :type => 'Proprietary' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'FamilyControls', 'ManagedSettings', 'DeviceActivity'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = '**/*.{h,m,swift}'
end
