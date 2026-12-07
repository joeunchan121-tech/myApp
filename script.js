$(document).ready(function () {
  let currentCityData = null;
  let tempChart = null;
  let bookmarks = JSON.parse(localStorage.getItem('weatherfit_bookmarks')) || ['Seoul', 'Busan'];

  renderBookmarks();
  fetchWeatherByCity('Seoul');

  $('#search-btn').on('click', function () {
    const query = $('#city-input').val().trim();
    if (!query) {
      showStatus('입력 오류: 조회할 도시 이름을 입력해 주세요.', 'status-error');
      $('#city-input').focus();
      return;
    }
    fetchWeatherByCity(query);
  });

  $('#city-input').on('keypress', function (e) {
    if (e.which === 13) {
      $('#search-btn').click();
    }
  });

  $('.chip').on('click', function () {
    const city = $(this).data('city');
    $('#city-input').val(city);
    fetchWeatherByCity(city);
  });

  $('#bookmark-btn').on('click', function () {
    if (!currentCityData) return;
    const cityName = currentCityData.name;
    const idx = bookmarks.indexOf(cityName);

    if (idx === -1) {
      bookmarks.push(cityName);
      showToast(`'${cityName}' 지역이 즐겨찾기에 추가되었습니다.`);
    } else {
      bookmarks.splice(idx, 1);
      showToast(`'${cityName}' 지역이 즐겨찾기에서 삭제되었습니다.`);
    }

    localStorage.setItem('weatherfit_bookmarks', JSON.stringify(bookmarks));
    renderBookmarks();
    updateBookmarkButton();
  });

  $(document).on('click', '.bookmark-tag', function (e) {
    if ($(e.target).hasClass('remove-bookmark')) return;
    const city = $(this).data('city');
    $('#city-input').val(city);
    fetchWeatherByCity(city);
  });

  $(document).on('click', '.remove-bookmark', function () {
    const city = $(this).parent().data('city');
    bookmarks = bookmarks.filter(item => item !== city);
    localStorage.setItem('weatherfit_bookmarks', JSON.stringify(bookmarks));
    renderBookmarks();
    updateBookmarkButton();
    showToast(`'${city}' 즐겨찾기가 해제되었습니다.`);
  });

  $('#toggle-tip-btn').on('click', function () {
    const $btn = $(this);
    $('#outfit-detail-box').stop(true, true).slideToggle(250, function () {
      const isVisible = $(this).is(':visible');
      $btn.text(isVisible ? '상세 팁 접기 ▲' : '상세 팁 펼치기 ▼');
    });
  });

  async function fetchWeatherByCity(cityName) {
    showStatus('로딩 중: 실시간 기상 데이터를 불러오고 있습니다...', 'status-loading');
    $('#dashboard').addClass('hidden');

    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=ko&format=json`;
      const geoRes = await fetch(geoUrl);
      if (!geoRes.ok) throw new Error('지오코딩 API 응답 오류');

      const geoData = await geoRes.json();
      if (!geoData.results || geoData.results.length === 0) {
        showStatus(`검색 결과 없음: '${cityName}'에 해당하는 지역을 찾을 수 없습니다. 영문 도시명(예: Seoul, Tokyo)으로 다시 시도해 주세요.`, 'status-empty');
        return;
      }

      const place = geoData.results[0];
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m&timezone=auto&forecast_days=2`;

      const weatherRes = await fetch(weatherUrl);
      if (!weatherRes.ok) throw new Error('기상 API 응답 오류');

      const weatherData = await weatherRes.json();

      currentCityData = {
        name: place.name,
        country: place.country || '',
        current: weatherData.current,
        hourly: weatherData.hourly
      };

      updateDashboard(currentCityData);
      $('#status-box').addClass('hidden');
      $('#dashboard').removeClass('hidden').hide().fadeIn(300);

    } catch (error) {
      showStatus('요청 실패: 네트워크 연결 또는 외부 API 서버 상태를 확인해 주세요.', 'status-error');
    }
  }

  function updateDashboard(data) {
    const { name, country, current, hourly } = data;
    const weatherInfo = interpretWeatherCode(current.weather_code);

    $('#location-name').text(name);
    $('#location-country').text(country);
    $('#weather-icon').text(weatherInfo.icon);
    $('#current-temp').text(`${Math.round(current.temperature_2m)}°C`);
    $('#weather-desc').text(weatherInfo.desc);
    $('#apparent-temp').text(`${Math.round(current.apparent_temperature)}°C`);
    $('#humidity').text(`${current.relative_humidity_2m}%`);
    $('#wind-speed').text(`${current.wind_speed_10m} km/h`);

    updateBookmarkButton();
    renderOutfitGuide(current.apparent_temperature, current.weather_code);
    renderTemperatureChart(hourly);
  }

  function renderOutfitGuide(apparentTemp, weatherCode) {
    let badge = '';
    let title = '';
    let items = [];
    let advice = '';

    if (apparentTemp >= 28) {
      badge = '한여름 폭염 주의';
      title = '통풍이 잘되는 초경량 여름 복장';
      items = ['민소매 또는 얇은 반팔 티셔츠', '반바지, 린넨 팬츠', '자외선 차단용 선글라스 및 모자'];
      advice = '체감온도가 매우 높습니다. 수분을 자주 섭취하고 햇볕이 강한 시간대 야외 활동을 자제하세요.';
    } else if (apparentTemp >= 23) {
      badge = '초여름·더운 날씨';
      title = '가벼운 반팔 위주의 활동적인 코디';
      items = ['반팔 티셔츠, 얇은 셔츠', '면바지, 슬랙스, 데님 팬츠', '실내 냉방 대비 얇은 가디건'];
      advice = '야외 활동하기 쾌적하지만 실내 에어컨 바람이 강할 수 있으니 얇은 겉옷을 챙기면 좋습니다.';
    } else if (apparentTemp >= 17) {
      badge = '선선한 봄·가을';
      title = '긴팔 티셔츠와 얇은 아우터 조합';
      items = ['긴팔 티셔츠, 얇은 니트, 맨투맨', '가디건, 후드집업, 바람막이', '청바지 또는 면바지'];
      advice = '낮과 밤의 일교차가 발생할 수 있으므로 쉽게 입고 벗을 수 있는 레이어드 복장을 추천합니다.';
    } else if (apparentTemp >= 10) {
      badge = '쌀쌀한 간절기';
      title = '보온성을 챙긴 간절기 아우터 코디';
      items = ['자켓, 야상, 트렌치코트', '기모 없는 맨투맨 또는 니트', '긴바지 및 발목을 덮는 양말'];
      advice = '바람이 불면 다소 춥게 느껴질 수 있으니 겉옷을 꼭 착용하세요.';
    } else if (apparentTemp >= 4) {
      badge = '초겨울 추위';
      title = '코트 및 경량 패딩 중심의 보온 코디';
      items = ['울 코트, 경량 패딩, 플리스 자켓', '두꺼운 니트, 히트텍 이너웨어', '기모 바지 또는 두꺼운 데님'];
      advice = '체감온도가 낮아 보온이 중요합니다. 목을 감싸는 머플러를 활용하면 체온 유지에 큰 도움이 됩니다.';
    } else {
      badge = '한겨울 강추위';
      title = '두꺼운 패딩과 방한용품 필수 착용';
      items = ['롱패딩 또는 헤비 다운 패딩', '기모 후드·니트 + 발열 내의(히트텍)', '목도리, 장갑, 방한화'];
      advice = '영하권 추위 또는 강한 한기가 느껴지는 날씨입니다. 노출 부위를 최소화해 저체온증을 예방하세요.';
    }

    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(weatherCode)) {
      items.push('접이식 우산 및 방수 신발');
      advice += ' 현재 비 예보가 있으므로 외출 시 우산을 반드시 지참하세요.';
    }

    $('#outfit-badge').text(badge);
    $('#outfit-title').text(title);
    $('#outfit-items').empty();
    items.forEach(item => {
      $('#outfit-items').append(`<li>${item}</li>`);
    });
    $('#weather-advice').text(advice);
  }

  function renderTemperatureChart(hourly) {
    const now = new Date();
    const currentHourStr = now.toISOString().slice(0, 13);
    let startIndex = hourly.time.findIndex(t => t.startsWith(currentHourStr));
    if (startIndex === -1) startIndex = 0;

    const labels = hourly.time.slice(startIndex, startIndex + 12).map(t => `${t.slice(11, 13)}시`);
    const temps = hourly.temperature_2m.slice(startIndex, startIndex + 12);

    const ctx = document.getElementById('temp-chart').getContext('2d');
    if (tempChart) {
      tempChart.destroy();
    }

    tempChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: '예상 기온 (°C)',
          data: temps,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.12)',
          borderWidth: 3,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: '#2563eb',
          pointRadius: 4,
          fill: true,
          tension: 0.35
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            ticks: {
              callback: function (value) {
                return value + '°C';
              }
            }
          }
        }
      }
    });
  }

  function renderBookmarks() {
    const $list = $('#bookmark-list');
    $list.empty();

    if (bookmarks.length === 0) {
      $list.append('<p class="empty-bookmark">저장된 즐겨찾기 지역이 없습니다.</p>');
      return;
    }

    bookmarks.forEach(city => {
      const $tag = $(`
        <div class="bookmark-tag" data-city="${city}">
          <span>${city}</span>
          <button class="remove-bookmark" title="삭제">×</button>
        </div>
      `);
      $list.append($tag);
    });
  }

  function updateBookmarkButton() {
    if (!currentCityData) return;
    const isSaved = bookmarks.includes(currentCityData.name);
    const $btn = $('#bookmark-btn');
    if (isSaved) {
      $btn.addClass('active').text('★ 즐겨찾기 됨');
    } else {
      $btn.removeClass('active').text('☆ 즐겨찾기 추가');
    }
  }

  function showStatus(message, typeClass) {
    $('#status-box')
      .removeClass('hidden status-loading status-error status-empty')
      .addClass(typeClass)
      .text(message);
  }

  function showToast(message) {
    $('#toast')
      .stop(true, true)
      .text(message)
      .fadeIn(200)
      .delay(1800)
      .fadeOut(300);
  }

  function interpretWeatherCode(code) {
    if (code === 0) return { icon: '☀️', desc: '맑음' };
    if ([1, 2, 3].includes(code)) return { icon: '⛅', desc: '구름 조금 / 흐림' };
    if ([45, 48].includes(code)) return { icon: '🌫️', desc: '안개' };
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return { icon: '🌧️', desc: '비 / 소나기' };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: '❄️', desc: '눈' };
    if ([95, 96, 99].includes(code)) return { icon: '⛈️', desc: '뇌우' };
    return { icon: '🌤️', desc: '보통' };
  }
});
