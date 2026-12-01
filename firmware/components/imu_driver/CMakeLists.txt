idf_component_register(
    SRCS
        "src/lsm6ds3.c"
        "src/imu_driver.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config esp_driver_i2c esp_timer
    PRIV_REQUIRES log
)
