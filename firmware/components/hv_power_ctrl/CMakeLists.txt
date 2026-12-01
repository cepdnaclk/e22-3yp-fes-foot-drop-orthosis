idf_component_register(
    SRCS
        "src/mcp41100.c"
        "src/mcp4921.c"
        "src/hv_power_ctrl.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config esp_driver_spi esp_driver_gpio freertos
    PRIV_REQUIRES log
)
