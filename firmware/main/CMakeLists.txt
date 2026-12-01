idf_component_register(
    SRCS
        "main.c"
    INCLUDE_DIRS "."
    REQUIRES
        board_config
        hv_power_ctrl
        stim_driver
        safety_monitor
        imu_driver
        fsr_driver
        gait_engine
        telemetry_comms
        esp_driver_gpio
        esp_driver_i2c
        esp_driver_spi
        esp_adc
        nvs_flash
        freertos
        esp_timer
    PRIV_REQUIRES log esp_system
)
