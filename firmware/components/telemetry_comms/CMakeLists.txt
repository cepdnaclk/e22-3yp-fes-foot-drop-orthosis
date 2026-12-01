idf_component_register(
    SRCS
        "src/ble_service.c"
        "src/uart_cli.c"
        "src/telemetry_comms.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config gait_engine stim_driver safety_monitor esp_driver_uart bt nvs_flash freertos
    PRIV_REQUIRES log
)
